import { Router } from "express";
import rateLimit from "express-rate-limit";
import crypto from "crypto";
import { z } from "zod";
import prisma from "../lib/prisma";
import { env } from "../config/env";
import { storage } from "../services/storage";
import { enqueueGeneration } from "../queue/generation-queue";
import { updateProjectOutline } from "../services/generation/orchestrator";
import type { VkrOutline } from "../services/generation/types";
import { getUsageFromMetadata } from "../services/generation/usage-tracker";
import { getTimingFromMetadata, markGenConfirmed } from "../services/generation/timing-tracker";
import { fixFilenameEncoding } from "../utils/filename";

const router = Router();

const startLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: env.genStartRateLimit,
  message: { error: "Слишком много запросов. Попробуйте позже." },
});

const startSchema = z.object({
  topic: z.string().min(5).max(2000),
  workType: z.enum(["vkr"]).default("vkr"),
});

function sessionToken(req: { headers: { cookie?: string } }, res: { cookie: (n: string, v: string, o: object) => void }) {
  const match = req.headers.cookie?.match(/gen_session=([^;]+)/);
  if (match) return match[1];
  const token = crypto.randomBytes(24).toString("hex");
  res.cookie("gen_session", token, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 7 * 24 * 3600 * 1000,
  });
  return token;
}

router.post("/start", startLimit, async (req, res) => {
  const parsed = startSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message });
  }

  const token = sessionToken(req, res);
  const project = await prisma.generationProject.create({
    data: {
      sessionToken: token,
      topic: parsed.data.topic.trim(),
      workType: parsed.data.workType,
      targetPages: 65,
      status: "draft",
      expiresAt: new Date(Date.now() + env.fileTtlDays * 86400000),
    },
  });

  await enqueueGeneration(project.id, "research_plan");

  return res.status(201).json({ id: project.id, status: project.status });
});

router.get("/stats/today", async (_req, res) => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const count = await prisma.generationProject.count({
    where: { createdAt: { gte: start } },
  });
  return res.json({ count });
});

function projectListItem(p: {
  id: string;
  topic: string;
  status: string;
  progress: number;
  scoreAp: number | null;
  createdAt: Date;
  updatedAt: Date;
  docxUrl: string | null;
  pdfUrl: string | null;
  metadata: unknown;
}) {
  return {
    id: p.id,
    topic: p.topic,
    status: p.status,
    progress: p.progress,
    scoreAp: p.scoreAp,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    hasDocx: Boolean(p.docxUrl),
    hasPdf: Boolean(p.pdfUrl),
    usage: getUsageFromMetadata(p.metadata),
    timing: getTimingFromMetadata(p.metadata),
  };
}

router.get("/projects", async (req, res) => {
  const token = req.headers.cookie?.match(/gen_session=([^;]+)/)?.[1];
  const all = req.query.all === "1" || req.query.all === "true";
  const extraIds =
    typeof req.query.ids === "string"
      ? req.query.ids.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 50)
      : [];

  const select = {
    id: true,
    topic: true,
    status: true,
    progress: true,
    scoreAp: true,
    createdAt: true,
    updatedAt: true,
    docxUrl: true,
    pdfUrl: true,
    metadata: true,
  } as const;

  if (all) {
    const items = await prisma.generationProject.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      select,
    });
    return res.json({ items: items.map(projectListItem) });
  }

  const [sessionItems, extraItems, activeRecent] = await Promise.all([
    token
      ? prisma.generationProject.findMany({
          where: { sessionToken: token },
          orderBy: { createdAt: "desc" },
          take: 50,
          select,
        })
      : Promise.resolve([]),
    extraIds.length
      ? prisma.generationProject.findMany({
          where: { id: { in: extraIds } },
          select,
        })
      : Promise.resolve([]),
    prisma.generationProject.findMany({
      where: {
        status: { notIn: ["done", "error"] },
        updatedAt: { gte: new Date(Date.now() - 24 * 3600 * 1000) },
      },
      orderBy: { updatedAt: "desc" },
      take: 5,
      select,
    }),
  ]);

  const merged = new Map<string, (typeof sessionItems)[number]>();
  for (const p of [...sessionItems, ...extraItems, ...activeRecent]) merged.set(p.id, p);
  const items = [...merged.values()].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  return res.json({ items: items.map(projectListItem) });
});

/** Привязать проект к cookie-сессии браузера (чтобы отображался в «Мои работы»). */
router.post("/:id/adopt", async (req, res) => {
  const project = await prisma.generationProject.findUnique({ where: { id: req.params.id } });
  if (!project) return res.status(404).json({ error: "Не найдено" });
  const token = sessionToken(req, res);
  if (project.sessionToken === token) {
    return res.json({ ok: true });
  }
  try {
    await prisma.generationProject.update({
      where: { id: project.id },
      data: { sessionToken: token },
    });
  } catch {
    /* legacy unique index — не роняем API */
  }
  return res.json({ ok: true });
});

router.get("/:id", async (req, res) => {
  const project = await prisma.generationProject.findUnique({
    where: { id: req.params.id },
    include: {
      sources: { where: { verification: "verified" }, take: 50 },
      _count: { select: { sources: true, sections: true } },
    },
  });
  if (!project) return res.status(404).json({ error: "Не найдено" });

  return res.json({
    id: project.id,
    topic: project.topic,
    status: project.status,
    progress: project.progress,
    domain: project.domain,
    errorText: project.errorText,
    scoreAp: project.scoreAp,
    sourceCount: project._count.sources,
    sectionCount: project._count.sections,
    hasDocx: Boolean(project.docxUrl),
    hasPdf: Boolean(project.pdfUrl),
    hasPreview: Boolean(project.previewHtml),
    usage: getUsageFromMetadata(project.metadata),
    timing: getTimingFromMetadata(project.metadata),
  });
});

router.get("/:id/plan", async (req, res) => {
  const project = await prisma.generationProject.findUnique({
    where: { id: req.params.id },
    include: { sources: { where: { verification: "verified" } } },
  });
  if (!project) return res.status(404).json({ error: "Не найдено" });

  return res.json({
    outline: project.outlineJson,
    minSources: env.genMinSources,
    hardMinSources: env.genHardMinSources,
    sources: project.sources.map((s) => ({
      id: s.id,
      title: s.title,
      authors: s.authors,
      year: s.year,
      url: s.url,
      provider: s.provider,
      sourceType: s.sourceType,
    })),
    status: project.status,
    progress: project.progress,
    topic: project.topic,
  });
});

const planSchema = z.object({
  outline: z.record(z.unknown()),
});

router.put("/:id/plan", async (req, res) => {
  const parsed = planSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Неверный план" });

  const project = await prisma.generationProject.findUnique({ where: { id: req.params.id } });
  if (!project) return res.status(404).json({ error: "Не найдено" });
  if (project.status !== "plan_ready" && project.status !== "draft") {
    return res.status(400).json({ error: "План уже подтверждён" });
  }

  await updateProjectOutline(project.id, parsed.data.outline as unknown as VkrOutline);
  return res.json({ ok: true });
});

router.post("/:id/confirm", async (req, res) => {
  const project = await prisma.generationProject.findUnique({
    where: { id: req.params.id },
    include: { sources: { where: { verification: "verified" } } },
  });
  if (!project) return res.status(404).json({ error: "Не найдено" });
  if (project.status !== "plan_ready") {
    return res.status(400).json({ error: "Сначала дождитесь готовности плана" });
  }
  const hardMinSources = Math.min(env.genMinSources, env.genHardMinSources);
  if (project.sources.length < hardMinSources) {
    return res.status(400).json({
      error: `Недостаточно проверенных источников (${project.sources.length} из ${env.genMinSources}). Уточните тему или попробуйте позже.`,
    });
  }

  await prisma.generationProject.update({
    where: { id: project.id },
    data: { status: "confirmed" },
  });
  await markGenConfirmed(project.id);
  await enqueueGeneration(project.id, "full_generate");
  return res.json({ ok: true, status: "confirmed" });
});

router.get("/:id/events", async (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  let closed = false;
  req.on("close", () => {
    closed = true;
  });

  const send = (obj: unknown) => res.write(`data: ${JSON.stringify(obj)}\n\n`);
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  try {
    while (!closed) {
      const p = await prisma.generationProject.findUnique({
        where: { id: req.params.id },
        select: {
          id: true,
          status: true,
          progress: true,
          errorText: true,
          docxUrl: true,
          pdfUrl: true,
          scoreAp: true,
          metadata: true,
        },
      });
      if (!p) {
        send({ error: "not_found" });
        break;
      }
      send({
        ...p,
        usage: getUsageFromMetadata(p.metadata),
        timing: getTimingFromMetadata(p.metadata),
        metadata: undefined,
      });
      if (p.status === "done" || p.status === "error") break;
      await sleep(2000);
    }
  } finally {
    res.end();
  }
});

router.get("/:id/preview", async (req, res) => {
  const project = await prisma.generationProject.findUnique({ where: { id: req.params.id } });
  if (!project?.previewHtml) return res.status(404).json({ error: "Просмотр недоступен" });
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  return res.send(project.previewHtml);
});

router.get("/:id/download/:format", async (req, res) => {
  const format = req.params.format;
  if (format !== "docx" && format !== "pdf") {
    return res.status(400).json({ error: "Формат: docx или pdf" });
  }

  const project = await prisma.generationProject.findUnique({ where: { id: req.params.id } });
  if (!project) return res.status(404).json({ error: "Не найдено" });

  const key = format === "docx" ? project.docxUrl : project.pdfUrl;
  if (!key || !(await storage.exists(key))) {
    return res.status(404).json({ error: "Файл ещё не готов" });
  }

  const buf = await storage.read(key);
  const base = fixFilenameEncoding(project.topic.slice(0, 60).replace(/[^\p{L}\p{N}\s-]/gu, ""));
  const fileName = `${base || "vkr"}.${format}`;
  res.setHeader(
    "Content-Type",
    format === "docx"
      ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      : "application/pdf"
  );
  res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`);
  return res.send(buf);
});

export default router;
