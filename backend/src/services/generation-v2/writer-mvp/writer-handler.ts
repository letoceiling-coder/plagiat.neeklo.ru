// @ts-nocheck
import prisma from "../../../lib/prisma";
import { logger } from "../../../lib/logger";
import { generationV2EventRepo } from "../shared/repositories/prisma.repositories";
import type { GenerationTask } from "../shared/types/generation-intelligence.types";
import type { ChapterWritingPackage } from "../shared/types/writing.types";
import type { ProjectGenerationMemory } from "../generation-intelligence/generation-handler";
import type { ProjectWritingMemory } from "../writing/writing-handler";
import type { WriterMvpApiResult, WriterMvpMetrics, WriterMvpRunResult } from "../shared/types/writer-mvp.types";
import {
  findWritingPackageForTask,
  pickSectionTask,
} from "./writer-input-builder";
import { runWriterMvp, createEmptyWriterMvpMetrics, accumulateMetrics } from "./writer-engine";

export interface ProjectWriterMvpMemory extends ProjectWritingMemory, ProjectGenerationMemory {
  writerMvpResult?: WriterMvpRunResult;
  writerMvpMetrics?: WriterMvpMetrics;
  writerMvpError?: string | null;
}

async function loadWriterContext(
  projectId: string,
  opts?: { taskId?: string; sectionId?: string }
) {
  const [project, pm] = await Promise.all([
    prisma.generationV2Project.findUnique({ where: { id: projectId } }),
    prisma.generationV2ProjectMemory.findUnique({ where: { projectId } }),
  ]);
  if (!project) throw new Error("Project not found");

  const mem = (pm?.memoryJson ?? {}) as ProjectWriterMvpMemory;
  if (!mem.generationTasks?.length) {
    throw new Error("Generation tasks missing — run generation intelligence (2C) first");
  }
  if (!mem.chapterWritingPackages?.length) {
    throw new Error("Writing packages missing — run writing preparation (2B) first");
  }

  const task = pickSectionTask(mem.generationTasks, opts);
  const writingPackage = findWritingPackageForTask(task, mem.chapterWritingPackages);

  return {
    projectId,
    topic: project.topic,
    taskId: task.id,
    generationTask: task,
    writingPackage,
  };
}

async function persistWriterMvp(projectId: string, result: WriterMvpRunResult, metrics: WriterMvpMetrics) {
  const pm = await prisma.generationV2ProjectMemory.findUnique({ where: { projectId } });
  const existing = (pm?.memoryJson ?? {}) as Record<string, unknown>;

  await prisma.generationV2ProjectMemory.upsert({
    where: { projectId },
    create: {
      projectId,
      version: 1,
      memoryJson: {
        ...existing,
        writerMvpResult: result,
        writerMvpMetrics: metrics,
        writerMvpError: null,
      } as object,
    },
    update: {
      memoryJson: {
        ...existing,
        writerMvpResult: result,
        writerMvpMetrics: metrics,
        writerMvpError: null,
      } as object,
    },
  });
}

export async function runWriterMvpPhase3A(
  projectId: string,
  opts?: { taskId?: string; sectionId?: string }
): Promise<WriterMvpRunResult> {
  const started = Date.now();
  await generationV2EventRepo.append(projectId, "WriterMvpStarted", { phase: "3A" });

  const ctx = await loadWriterContext(projectId, opts);
  const result = await runWriterMvp(ctx);

  const pm = await prisma.generationV2ProjectMemory.findUnique({ where: { projectId } });
  const mem = (pm?.memoryJson ?? {}) as ProjectWriterMvpMemory;
  const metrics = accumulateMetrics(mem.writerMvpMetrics ?? createEmptyWriterMvpMetrics(), result.output);

  await persistWriterMvp(projectId, result, metrics);

  await generationV2EventRepo.append(projectId, "WriterMvpCompleted", {
    phase: "3A",
    taskId: result.output.taskId,
    sectionId: result.output.sectionId,
    wordCount: result.output.wordCount,
    elapsedMs: Date.now() - started,
  });

  logger.info(
    `[gen-v2] writer mvp 3A project=${projectId} section=${result.output.sectionId} words=${result.output.wordCount}`
  );

  return result;
}

export async function getWriterMvpResultResponse(projectId: string): Promise<WriterMvpApiResult> {
  const pm = await prisma.generationV2ProjectMemory.findUnique({ where: { projectId } });
  const mem = (pm?.memoryJson ?? {}) as ProjectWriterMvpMemory;

  return {
    status: mem.writerMvpResult ? "completed" : mem.writerMvpError ? "failed" : "idle",
    result: mem.writerMvpResult ?? null,
    metrics: mem.writerMvpMetrics ?? createEmptyWriterMvpMetrics(),
    error: mem.writerMvpError ?? null,
  };
}

export async function getWriterMvpMetricsResponse(projectId: string): Promise<WriterMvpMetrics> {
  const data = await getWriterMvpResultResponse(projectId);
  return data.metrics;
}

export async function getWriterMvpPreviewResponse(projectId: string) {
  try {
    const ctx = await loadWriterContext(projectId);
    return {
      ready: true,
      taskId: ctx.taskId,
      sectionId: ctx.writingPackage.sectionId,
      sectionTitle: ctx.writingPackage.sectionMemory.title,
      chapterNum: ctx.writingPackage.chapterNum,
      writingPackageId: ctx.writingPackage.id,
      expectedLengthWords: ctx.generationTask.expectedLength,
      model: "stub-claude/sonnet",
    };
  } catch (e) {
    return { ready: false, error: e instanceof Error ? e.message : "Not ready" };
  }
}

export { loadWriterContext };
