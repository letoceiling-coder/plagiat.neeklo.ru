// @ts-nocheck
import prisma from "../../../lib/prisma";
import { logger } from "../../../lib/logger";
import { generationV2EventRepo, generationV2ProjectRepo } from "../shared/repositories/prisma.repositories";
import type {
  ChapterWritingPackage,
  WritingPackage,
} from "../shared/types/writing.types";
import type {
  GenerationApiResponse,
  GenerationIntelligenceResult,
  GenerationLoadContext,
  GenerationMetrics,
  GenerationValidationReport,
} from "../shared/types/generation-intelligence.types";
import type { ProjectWritingMemory } from "../writing/writing-handler";
import { runGenerationIntelligence } from "./generation-pipeline";
import { PROJECT_COST_CAP_USD, PROJECT_TOKEN_CAP } from "./generation-constants";

export interface ProjectGenerationMemory {
  generationTasks?: GenerationIntelligenceResult["tasks"];
  generationDag?: GenerationIntelligenceResult["dag"];
  generationMetrics?: GenerationMetrics;
  generationValidation?: GenerationValidationReport;
  generationCompletedAt?: string;
}

async function loadGenerationContext(projectId: string): Promise<GenerationLoadContext> {
  const [project, pm] = await Promise.all([
    prisma.generationV2Project.findUnique({ where: { id: projectId } }),
    prisma.generationV2ProjectMemory.findUnique({ where: { projectId } }),
  ]);
  if (!project) throw new Error("Project not found");

  const mem = (pm?.memoryJson ?? {}) as ProjectWritingMemory & ProjectGenerationMemory;
  const chapterPackages = mem.chapterWritingPackages;
  if (!chapterPackages?.length) {
    throw new Error("Writing packages missing — run writing preparation (2B) first");
  }

  const writingPackages: WritingPackage[] = chapterPackages.flatMap((ch: ChapterWritingPackage) => ch.sections);

  return {
    projectId,
    topic: project.topic,
    writingPackages,
    projectCostCapUsd: PROJECT_COST_CAP_USD,
    projectTokenCap: PROJECT_TOKEN_CAP,
  };
}

async function persistGeneration(projectId: string, result: GenerationIntelligenceResult) {
  const pm = await prisma.generationV2ProjectMemory.findUnique({ where: { projectId } });
  const existing = (pm?.memoryJson ?? {}) as Record<string, unknown>;

  await prisma.generationV2ProjectMemory.upsert({
    where: { projectId },
    create: {
      projectId,
      version: 1,
      memoryJson: {
        ...existing,
        generationTasks: result.tasks,
        generationDag: result.dag,
        generationMetrics: result.metrics,
        generationValidation: result.validation,
        generationCompletedAt: new Date().toISOString(),
      } as object,
    },
    update: {
      memoryJson: {
        ...existing,
        generationTasks: result.tasks,
        generationDag: result.dag,
        generationMetrics: result.metrics,
        generationValidation: result.validation,
        generationCompletedAt: new Date().toISOString(),
      } as object,
    },
  });
}

export async function computeGenerationIntelligence(projectId: string): Promise<GenerationIntelligenceResult> {
  const ctx = await loadGenerationContext(projectId);
  return runGenerationIntelligence(ctx);
}

export async function runGenerationIntelligencePhase2C(projectId: string): Promise<GenerationIntelligenceResult> {
  const started = Date.now();
  await generationV2EventRepo.append(projectId, "GenerationIntelligenceStarted", { phase: "2C" });

  const result = await computeGenerationIntelligence(projectId);
  await persistGeneration(projectId, result);

  const workflow = await prisma.generationV2WorkflowInstance.findUnique({ where: { projectId } });
  if (workflow) {
    await prisma.generationV2WorkflowInstance.update({
      where: { id: workflow.id },
      data: {
        currentState: "plan_ready",
        stateJson: {
          ...(typeof workflow.stateJson === "object" && workflow.stateJson ? workflow.stateJson : {}),
          checkpoint: "after.generation_intelligence",
          completedNodes: {
            ...((workflow.stateJson as { completedNodes?: Record<string, unknown> })?.completedNodes ?? {}),
            "node.gen.intelligence": { status: "success", at: new Date().toISOString() },
          },
          generationTaskCount: result.tasks.length,
          estimatedCostUsd: result.metrics.totalEstimatedCostUsd,
        },
      },
    });

    await prisma.generationV2Checkpoint.create({
      data: {
        workflowInstanceId: workflow.id,
        name: "after.generation_intelligence",
        blobJson: {
          taskCount: result.tasks.length,
          metrics: result.metrics,
          dagWaves: result.dag.parallelWaves,
        } as object,
      },
    });
  }

  await generationV2ProjectRepo.updateStatus(projectId, "plan_ready", 35);
  await generationV2EventRepo.append(projectId, "GenerationIntelligenceCompleted", {
    phase: "2C",
    tasks: result.tasks.length,
    estimatedCostUsd: result.metrics.totalEstimatedCostUsd,
    estimatedTimeMs: result.metrics.totalEstimatedTimeMs,
    durationMs: Date.now() - started,
  });

  logger.info(
    `[gen-v2] generation intelligence 2C project=${projectId} tasks=${result.tasks.length} cost=$${result.metrics.totalEstimatedCostUsd}`
  );

  return result;
}

async function readGenerationMemory(projectId: string): Promise<ProjectGenerationMemory> {
  const pm = await prisma.generationV2ProjectMemory.findUnique({ where: { projectId } });
  return (pm?.memoryJson ?? {}) as ProjectGenerationMemory;
}

export async function getGenerationResponse(projectId: string): Promise<GenerationApiResponse> {
  const stored = await readGenerationMemory(projectId);
  if (stored.generationTasks?.length) {
    return {
      status: "ready",
      tasks: stored.generationTasks,
      dag: stored.generationDag ?? null,
      metrics: stored.generationMetrics ?? null,
      validation: stored.generationValidation ?? null,
    };
  }

  try {
    const result = await computeGenerationIntelligence(projectId);
    return {
      status: "ready",
      tasks: result.tasks,
      dag: result.dag,
      metrics: result.metrics,
      validation: result.validation,
    };
  } catch {
    return { status: "pending", tasks: [], dag: null, metrics: null, validation: null };
  }
}

export async function getGenerationMetricsResponse(projectId: string): Promise<GenerationMetrics | null> {
  const data = await getGenerationResponse(projectId);
  return data.metrics;
}

export async function getGenerationValidationResponse(projectId: string): Promise<GenerationValidationReport | null> {
  const stored = await readGenerationMemory(projectId);
  return stored.generationValidation ?? null;
}

export { loadGenerationContext };
