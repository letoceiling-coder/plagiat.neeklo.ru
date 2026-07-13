// @ts-nocheck
import type { GenerationMetrics } from "../shared/types/generation-intelligence.types";
import type { ExecutionState } from "../shared/types/execution.types";

/** Uses Phase 2C estimated cost only — no actual LLM billing. */
export function applyEstimatedCostFrom2C(state: ExecutionState, genMetrics: GenerationMetrics | null): void {
  state.metrics.estimatedCostUsd = genMetrics?.totalEstimatedCostUsd ?? state.metrics.estimatedCostUsd;
}

export function costSnapshot(state: ExecutionState) {
  return {
    estimatedCostUsd: state.metrics.estimatedCostUsd,
    actualCostUsd: null as number | null,
    source: "2C-estimate",
  };
}
