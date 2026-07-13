// @ts-nocheck
import type {
  PipelineMetrics,
  PipelineRunState,
  PipelineStageId,
  PipelineStageRecord,
} from "../shared/types/pipeline.types";
import { PIPELINE_PHASE } from "../shared/types/pipeline.types";
import { PIPELINE_STAGE_ORDER } from "./pipeline.constants";

let seq = 0;

export function createInitialPipelineState(projectId: string, topic: string): PipelineRunState {
  seq += 1;
  const stages: PipelineStageRecord[] = PIPELINE_STAGE_ORDER.map((s) => ({
    id: s.id,
    label: s.label,
    status: "pending",
    progress: 0,
    startedAt: null,
    finishedAt: null,
    elapsedMs: 0,
    costUsd: 0,
    error: null,
  }));

  return {
    runId: `pipe-${Date.now()}-${seq}`,
    projectId,
    topic,
    status: "idle",
    currentStage: null,
    overallProgress: 0,
    startedAt: null,
    finishedAt: null,
    stages,
    checkpoint: null,
    document: null,
    metrics: createEmptyPipelineMetrics(),
    error: null,
    phase: PIPELINE_PHASE,
  };
}

export function createEmptyPipelineMetrics(): PipelineMetrics {
  return {
    totalElapsedMs: 0,
    totalCostUsd: 0,
    sectionsWritten: 0,
    chaptersMerged: 0,
    referencesCount: 0,
    totalWords: 0,
    avgWordsPerSection: 0,
    docxSizeBytes: 0,
    qualityScore: null,
    tokensIn: 0,
    tokensOut: 0,
  };
}

export function startStage(state: PipelineRunState, stageId: PipelineStageId): PipelineRunState {
  const stages = state.stages.map((s) =>
    s.id === stageId
      ? { ...s, status: "running" as const, startedAt: new Date().toISOString(), error: null }
      : s
  );
  return {
    ...state,
    status: "running",
    currentStage: stageId,
    startedAt: state.startedAt ?? new Date().toISOString(),
    stages,
  };
}

export function completeStage(
  state: PipelineRunState,
  stageId: PipelineStageId,
  opts?: { costUsd?: number; progress?: number }
): PipelineRunState {
  const now = new Date().toISOString();
  const stages = state.stages.map((s) => {
    if (s.id !== stageId) return s;
    const started = s.startedAt ? new Date(s.startedAt).getTime() : Date.now();
    return {
      ...s,
      status: "completed" as const,
      progress: opts?.progress ?? 100,
      finishedAt: now,
      elapsedMs: Date.now() - started,
      costUsd: opts?.costUsd ?? s.costUsd,
    };
  });

  const completed = stages.filter((s) => s.status === "completed").length;
  const totalCostUsd = stages.reduce((sum, s) => sum + s.costUsd, 0);
  const totalElapsedMs = stages.reduce((sum, s) => sum + s.elapsedMs, 0);

  return {
    ...state,
    stages,
    overallProgress: Math.round((completed / stages.length) * 100),
    metrics: { ...state.metrics, totalCostUsd, totalElapsedMs },
  };
}

export function failStage(state: PipelineRunState, stageId: PipelineStageId, error: string): PipelineRunState {
  const stages = state.stages.map((s) =>
    s.id === stageId
      ? {
          ...s,
          status: "failed" as const,
          finishedAt: new Date().toISOString(),
          error,
        }
      : s
  );
  return { ...state, status: "failed", error, stages, currentStage: stageId };
}

export function skipStages(state: PipelineRunState, stageIds: PipelineStageId[]): PipelineRunState {
  const set = new Set(stageIds);
  const stages = state.stages.map((s) =>
    set.has(s.id) ? { ...s, status: "skipped" as const, progress: 100 } : s
  );
  return { ...state, stages };
}

export function markResearchSubgraphComplete(state: PipelineRunState, costUsd = 0): PipelineRunState {
  let next = state;
  for (const id of ["research", "discovery", "verification", "knowledge", "evidence_packs"] as PipelineStageId[]) {
    next = startStage(next, id);
    next = completeStage(next, id, { costUsd: costUsd / 5 });
  }
  return next;
}
