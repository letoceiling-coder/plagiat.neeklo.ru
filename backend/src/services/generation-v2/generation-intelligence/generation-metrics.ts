// @ts-nocheck
import type {
  GenerationIntelligenceResult,
  GenerationMetrics,
  GenerationTask,
  GenerationValidationReport,
} from "../shared/types/generation-intelligence.types";
import { buildGenerationDAG } from "./generation-dag";
import { buildTokenDistribution } from "./token-planner";
import { estimateProjectCost, fitsCostCap } from "./cost-planner";
import { fitsTokenCap } from "./token-planner";
import { planParallelWaves, estimateParallelTotalMs } from "./parallel-planner";
import { PROJECT_COST_CAP_USD, PROJECT_TOKEN_CAP } from "./generation-constants";

export function buildGenerationMetrics(
  tasks: GenerationTask[],
  dag: ReturnType<typeof buildGenerationDAG>,
  validation: GenerationValidationReport,
  durationMs: number,
  costCap: number,
  tokenCap: number
): GenerationMetrics {
  const tokenDistribution = buildTokenDistribution(tasks);
  const totalCost = estimateProjectCost(
    tasks.map((t) => t.estimatedCostUsd),
    tasks.map((t) => t.retryPolicy)
  );
  const waves = planParallelWaves(tasks);
  const totalTime = estimateParallelTotalMs(waves);

  const modelsUsed: Record<string, number> = {};
  for (const t of tasks) {
    modelsUsed[t.targetModel] = (modelsUsed[t.targetModel] ?? 0) + 1;
  }

  return {
    taskCount: tasks.length,
    totalEstimatedCostUsd: totalCost,
    totalEstimatedTimeMs: totalTime,
    parallelWaves: dag.parallelWaves,
    criticalPathMs: dag.criticalPathMs,
    tokenDistribution,
    modelsUsed,
    avgCostPerTask: tasks.length ? Math.round((totalCost / tasks.length) * 1000) / 1000 : 0,
    validationOk: validation.ok && fitsCostCap(totalCost, costCap) && fitsTokenCap(tokenDistribution, tokenCap),
    durationMs,
    phase: "2C",
  };
}

export function summarizeIntelligence(result: Omit<GenerationIntelligenceResult, "metrics"> & { metrics?: GenerationMetrics }) {
  return {
    tasks: result.tasks.length,
    cost: result.metrics?.totalEstimatedCostUsd,
    timeMs: result.metrics?.totalEstimatedTimeMs,
  };
}
