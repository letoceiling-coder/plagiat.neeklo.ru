import { Queue, UnrecoverableError, Worker } from "bullmq";
import Redis from "ioredis";
import { redisConnection } from "../lib/redis";
import { logger } from "../lib/logger";
import { GENERATION_QUEUE, type GenerationJobData } from "./generation-queue";
import { runFullGeneration, runResearchAndPlan } from "../services/generation/orchestrator";
import prisma from "../lib/prisma";
import { env } from "../config/env";

const ACTIVE_GENERATION_STATUSES = [
  "researching",
  "confirmed",
  "writing",
  "fact_check",
  "exporting",
  "ap_check",
] as const;

const STALE_GENERATION_MS = 20 * 60 * 1000;
const HEARTBEAT_MS = 60 * 1000;
const WATCHDOG_MS = 5 * 60 * 1000;

function isNonRetryableGenerationError(message: string): boolean {
  return /источников|релевантных|insufficient .*sources|quality gate failed/i.test(message);
}

async function markStaleGenerationProjects(): Promise<void> {
  const staleBefore = new Date(Date.now() - 3 * 60 * 60 * 1000);
  const result = await prisma.generationProject.updateMany({
    where: {
      status: { in: ["researching", "confirmed", "writing", "fact_check", "exporting", "ap_check"] },
      docxUrl: null,
      updatedAt: { lt: staleBefore },
    },
    data: {
      status: "error",
      errorText: "Generation stopped automatically: stale active job was cleared after worker restart.",
    },
  });

  if (result.count > 0) {
    logger.warn(`[gen] marked stale active projects as error: ${result.count}`);
  }
}

function rawRedis(): Redis {
  return new Redis(env.redisUrl, { maxRetriesPerRequest: null });
}

function startGenerationHeartbeat(projectId: string, jobId: string | undefined): () => void {
  const redis = rawRedis();
  let closed = false;
  const tick = async () => {
    if (closed) return;
    try {
      const project = await prisma.generationProject.findUnique({
        where: { id: projectId },
        select: { status: true },
      });
      if (!project || !ACTIVE_GENERATION_STATUSES.includes(project.status as never)) return;
      await prisma.generationProject.update({
        where: { id: projectId },
        data: { updatedAt: new Date() },
      });
      if (jobId) {
        await redis.srem(`bull:${GENERATION_QUEUE}:stalled`, jobId);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      logger.warn(`[gen] heartbeat failed project=${projectId}: ${msg}`);
    }
  };
  const timer = setInterval(tick, HEARTBEAT_MS);
  timer.unref?.();
  void tick();
  return () => {
    closed = true;
    clearInterval(timer);
    redis.disconnect();
  };
}

async function recoverStaleGenerationProjects(): Promise<void> {
  const staleBefore = new Date(Date.now() - STALE_GENERATION_MS);
  const projects = await prisma.generationProject.findMany({
    where: {
      status: { in: [...ACTIVE_GENERATION_STATUSES] },
      docxUrl: null,
      updatedAt: { lt: staleBefore },
    },
    orderBy: { updatedAt: "asc" },
    take: 5,
    select: { id: true, status: true, progress: true, updatedAt: true },
  });
  if (!projects.length) return;

  const queue = new Queue<GenerationJobData, void, string>(GENERATION_QUEUE, {
    connection: redisConnection(),
  });
  const redis = rawRedis();
  try {
    for (const project of projects) {
      const kind = project.status === "researching" ? "research_plan" : "full_generate";
      const jobId = `${project.id}_${kind}`;
      logger.warn(
        `[gen] watchdog resume project=${project.id}: status=${project.status} progress=${project.progress} updatedAt=${project.updatedAt.toISOString()}`
      );

      await redis.del(`bull:${GENERATION_QUEUE}:${jobId}:lock`);
      await redis.srem(`bull:${GENERATION_QUEUE}:stalled`, jobId);
      const old = await queue.getJob(jobId);
      if (old) {
        await old.remove().catch((e) => {
          const msg = e instanceof Error ? e.message : String(e);
          logger.warn(`[gen] watchdog could not remove old job ${jobId}: ${msg}`);
        });
      }

      await prisma.generationProject.update({
        where: { id: project.id },
        data: { errorText: null, updatedAt: new Date() },
      });
      await prisma.generationLog.create({
        data: {
          projectId: project.id,
          step: "watchdog",
          status: "resumed",
          message: `Stale generation job was restarted automatically after ${Math.round(
            (Date.now() - project.updatedAt.getTime()) / 60000
          )} min without heartbeat.`,
        },
      });
      await queue.add(kind, { projectId: project.id, kind }, { jobId });
    }
  } finally {
    await queue.close();
    redis.disconnect();
  }
}

function startGenerationWatchdog(): void {
  const run = () => {
    recoverStaleGenerationProjects().catch((e) => {
      const msg = e instanceof Error ? e.message : String(e);
      logger.error(`[gen] watchdog failed: ${msg}`);
    });
  };
  const timer = setInterval(run, WATCHDOG_MS);
  timer.unref?.();
  run();
}

export function startGenerationWorker(): Worker<GenerationJobData, void, string> {
  markStaleGenerationProjects().catch((e) => {
    const msg = e instanceof Error ? e.message : String(e);
    logger.error(`[gen] stale cleanup failed: ${msg}`);
  });
  startGenerationWatchdog();

  const worker = new Worker<GenerationJobData, void, string>(
    GENERATION_QUEUE,
    async (job) => {
      const { projectId, kind } = job.data;
      logger.info(`[gen] ${kind} project=${projectId}`);
      const project = await prisma.generationProject.findUnique({
        where: { id: projectId },
        select: { status: true },
      });
      if (!project || project.status === "error" || project.status === "done") {
        logger.warn(`[gen] skip ${kind} project=${projectId}: status=${project?.status ?? "missing"}`);
        return;
      }
      if (kind === "research_plan" && !["draft", "researching"].includes(project.status)) {
        logger.warn(`[gen] skip duplicate research_plan project=${projectId}: status=${project.status}`);
        return;
      }
      if (
        kind === "full_generate" &&
        !["confirmed", "writing", "fact_check", "exporting", "ap_check"].includes(project.status)
      ) {
        logger.warn(`[gen] skip duplicate full_generate project=${projectId}: status=${project.status}`);
        return;
      }
      const stopHeartbeat = startGenerationHeartbeat(projectId, job.id);
      try {
        if (kind === "research_plan") {
          await runResearchAndPlan(projectId);
        } else {
          await runFullGeneration(projectId);
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        await prisma.generationProject.update({
          where: { id: projectId },
          data: { status: "error", errorText: msg },
        });
        if (isNonRetryableGenerationError(msg)) {
          throw new UnrecoverableError(msg);
        }
        throw e;
      } finally {
        stopHeartbeat();
      }
    },
    {
      connection: redisConnection(),
      concurrency: Math.max(1, Math.min(4, env.genWorkerConcurrency)),
      lockDuration: 45 * 60 * 1000,
      stalledInterval: 120_000,
      maxStalledCount: 3,
    }
  );

  worker.on("failed", async (job, err) => {
    logger.error(`[gen] failed ${job?.data.projectId}: ${err.message}`);
    if (job?.data.projectId) {
      await prisma.generationProject
        .update({
          where: { id: job.data.projectId },
          data: {
            status: "error",
            errorText: `Генерация прервана: ${err.message}. Откройте проект - можно перезапустить.`,
          },
        })
        .catch(() => {});
    }
  });
  return worker;
}
