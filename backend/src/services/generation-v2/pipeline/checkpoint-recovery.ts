// @ts-nocheck
import prisma from "../../../lib/prisma";
import type { PipelineCheckpoint, PipelineRunState, PipelineStageId } from "../shared/types/pipeline.types";
import { PIPELINE_STAGE_ORDER } from "./pipeline.constants";

export interface ProjectPipelineMemory {
  pipelineState?: PipelineRunState;
}

export async function loadPipelineState(projectId: string): Promise<PipelineRunState | null> {
  const pm = await prisma.generationV2ProjectMemory.findUnique({ where: { projectId } });
  const mem = (pm?.memoryJson ?? {}) as ProjectPipelineMemory;
  return mem.pipelineState ?? null;
}

export async function persistPipelineState(state: PipelineRunState): Promise<void> {
  const pm = await prisma.generationV2ProjectMemory.findUnique({ where: { projectId: state.projectId } });
  const existing = (pm?.memoryJson ?? {}) as Record<string, unknown>;

  await prisma.generationV2ProjectMemory.upsert({
    where: { projectId: state.projectId },
    create: {
      projectId: state.projectId,
      version: 1,
      memoryJson: { ...existing, pipelineState: state } as object,
    },
    update: {
      memoryJson: { ...existing, pipelineState: state } as object,
    },
  });
}

export function saveCheckpoint(state: PipelineRunState, lastCompletedStage: PipelineStageId): PipelineRunState {
  const checkpoint: PipelineCheckpoint = {
    lastCompletedStage,
    savedAt: new Date().toISOString(),
    runId: state.runId,
  };
  return { ...state, checkpoint };
}

export function getResumeStageIndex(state: PipelineRunState): number {
  const last = state.checkpoint?.lastCompletedStage;
  if (!last) return 0;
  const idx = PIPELINE_STAGE_ORDER.findIndex((s) => s.id === last);
  return idx >= 0 ? idx + 1 : 0;
}

export function isStageCompleted(state: PipelineRunState, stageId: PipelineStageId): boolean {
  return state.stages.find((s) => s.id === stageId)?.status === "completed";
}
