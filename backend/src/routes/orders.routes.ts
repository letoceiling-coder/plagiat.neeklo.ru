import { Router } from "express";
import multer from "multer";
import path from "path";
import { z } from "zod";
import prisma from "../lib/prisma";
import { requireAuth } from "../auth/middleware";
import { verifyToken } from "../auth/jwt";
import { env } from "../config/env";
import { storage } from "../services/storage";
import { createOrder } from "../services/orders.service";
import { fixFilenameEncoding } from "../utils/filename";
import type { ProcessMode, Prisma } from "@prisma/client";

const router = Router();

const ALLOWED = new Set([".docx", ".pdf", ".doc"]);
const MIME_TO_TYPE: Record<string, string> = {
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/pdf": "pdf",
  "application/msword": "doc",
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 МБ
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED.has(ext)) cb(null, true);
    else cb(new Error("Поддерживаются только .docx, .pdf, .doc"));
  },
});

function fileType(name: string, mime: string): string {
  const ext = path.extname(name).toLowerCase().replace(".", "");
  return MIME_TO_TYPE[mime] || ext || "docx";
}

const createSchema = z.object({
  mode: z.enum(["uniqueness", "deai", "full", "check_only"]).default("full"),
});

/* POST /api/orders — загрузка документа и запуск обработки. */
router.post("/", requireAuth, upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Файл не передан" });
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message });
  }
  const ftype = fileType(req.file.originalname, req.file.mimetype);
  const fileName = fixFilenameEncoding(req.file.originalname);

  const created = await createOrder({
    buffer: req.file.buffer,
    fileName,
    fileType: ftype,
    fileSize: req.file.size,
    mode: parsed.data.mode as ProcessMode,
    userId: req.user!.sub,
    source: "web",
  });

  return res.status(201).json({ id: created.id });
});

/* GET /api/orders — журнал заказов с фильтрами. */
router.get("/", requireAuth, async (req, res) => {
  const { status, from, to, q } = req.query as Record<string, string>;
  const where: Prisma.OrderWhereInput = {};
  if (status) where.status = status as never;
  if (q) where.fileName = { contains: q, mode: "insensitive" };
  if (from || to) {
    where.createdAt = {};
    if (from) (where.createdAt as Prisma.DateTimeFilter).gte = new Date(from);
    if (to) (where.createdAt as Prisma.DateTimeFilter).lte = new Date(to + "T23:59:59");
  }

  const orders = await prisma.order.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { user: { select: { name: true, email: true } } },
  });

  return res.json({
    orders: orders.map((o) => ({
      id: o.id,
      fileName: fixFilenameEncoding(o.fileName),
      fileType: o.fileType,
      mode: o.mode,
      status: o.status,
      progress: o.progress,
      scoreBefore: o.scoreBefore,
      scoreAfter: o.scoreAfter,
      operator: o.user?.name ?? "—",
      hasResult: Boolean(o.resultUrl),
      hasReportDetailed: Boolean(o.reportDetailedUrl),
      hasReportBefore: Boolean(o.reportBeforeUrl),
      hasReportAfter: Boolean(o.reportAfterUrl),
      errorText: o.errorText,
      createdAt: o.createdAt,
    })),
  });
});

/* GET /api/orders/:id — детали заказа (включая reportData). */
router.get("/:id", requireAuth, async (req, res) => {
  const o = await prisma.order.findUnique({
    where: { id: req.params.id },
    include: {
      user: { select: { name: true, email: true } },
      logs: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!o) return res.status(404).json({ error: "Заказ не найден" });
  return res.json({ order: { ...o, fileName: fixFilenameEncoding(o.fileName) } });
});

/* GET /api/orders/:id/status — лёгкий поллинг статуса/прогресса. */
router.get("/:id/status", requireAuth, async (req, res) => {
  const o = await prisma.order.findUnique({
    where: { id: req.params.id },
    select: {
      id: true,
      status: true,
      progress: true,
      scoreBefore: true,
      scoreAfter: true,
      errorText: true,
    },
  });
  if (!o) return res.status(404).json({ error: "Заказ не найден" });
  return res.json(o);
});

/*
 * GET /api/orders/:id/events — поток прогресса (SSE).
 * EventSource не умеет слать заголовок Authorization, поэтому токен
 * передаётся в query (?token=...). Сервер опрашивает БД и пушит статус.
 */
router.get("/:id/events", async (req, res) => {
  if (!env.authDisabled) {
    const token = String(req.query.token || "");
    try {
      verifyToken(token);
    } catch {
      return res.status(401).end();
    }
  }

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
      const o = await prisma.order.findUnique({
        where: { id: req.params.id },
        select: {
          id: true,
          status: true,
          progress: true,
          scoreBefore: true,
          scoreAfter: true,
          errorText: true,
        },
      });
      if (!o) {
        send({ error: "not_found" });
        break;
      }
      send(o);
      if (o.status === "done" || o.status === "error") break;
      await sleep(1000);
    }
  } catch {
    // соединение оборвано — выходим тихо
  } finally {
    res.end();
  }
});

type Artifact = "result" | "report-before" | "report-after" | "report-detailed" | "source";

const ARTIFACT_FIELD: Record<Artifact, "resultUrl" | "reportBeforeUrl" | "reportAfterUrl" | "reportDetailedUrl" | "fileUrl"> = {
  result: "resultUrl",
  "report-before": "reportBeforeUrl",
  "report-after": "reportAfterUrl",
  "report-detailed": "reportDetailedUrl",
  source: "fileUrl",
};

/* GET /api/orders/:id/download/:artifact — скачивание артефактов. */
router.get("/:id/download/:artifact", requireAuth, async (req, res) => {
  const artifact = req.params.artifact as Artifact;
  const field = ARTIFACT_FIELD[artifact];
  if (!field) return res.status(400).json({ error: "Неизвестный артефакт" });

  const o = await prisma.order.findUnique({ where: { id: req.params.id } });
  if (!o) return res.status(404).json({ error: "Заказ не найден" });
  const key = o[field];
  if (!key) return res.status(404).json({ error: "Файл недоступен" });
  if (!(await storage.exists(key))) {
    return res.status(404).json({ error: "Файл удалён или не найден" });
  }

  const buffer = await storage.read(key);
  const safeName = fixFilenameEncoding(o.fileName);
  const baseName = safeName.replace(/\.[^.]+$/, "");
  const nameMap: Record<Artifact, string> = {
    result: `${baseName}_рерайт.docx`,
    "report-before": `${baseName}_отчёт_до.pdf`,
    "report-after": `${baseName}_отчёт_после.pdf`,
    "report-detailed": `${baseName}_подробный_отчёт.pdf`,
    source: safeName,
  };
  const fname = nameMap[artifact];
  const ext = path.extname(fname).toLowerCase();
  const ctype =
    ext === ".pdf"
      ? "application/pdf"
      : ext === ".docx"
      ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      : "application/octet-stream";

  res.setHeader("Content-Type", ctype);
  res.setHeader(
    "Content-Disposition",
    `attachment; filename*=UTF-8''${encodeURIComponent(fname)}`
  );
  return res.send(buffer);
});

export default router;
