// @ts-nocheck
import type { AssembledSection, PipelineMetrics, PipelineRunState } from "../shared/types/pipeline.types";
import { getCostTotal } from "../llm-runtime/cost-tracker";
import { getUsageSnapshot } from "../llm-runtime/usage-tracker";
import { countWords } from "../writer-mvp/stub-section-generator";

export function updatePipelineMetricsFromSections(
  state: PipelineRunState,
  sections: AssembledSection[]
): PipelineRunState {
  const totalWords = sections.reduce((sum, s) => sum + s.wordCount, 0);
  const usage = getUsageSnapshot()["stub-claude"];

  const metrics: PipelineMetrics = {
    ...state.metrics,
    sectionsWritten: sections.length,
    totalWords,
    avgWordsPerSection: sections.length ? Math.round(totalWords / sections.length) : 0,
    totalCostUsd: getCostTotal(),
    tokensIn: usage.inputTokens,
    tokensOut: usage.outputTokens,
  };

  return { ...state, metrics };
}

export function finalizePipelineMetrics(state: PipelineRunState): PipelineRunState {
  const stages = state.stages;
  return {
    ...state,
    metrics: {
      ...state.metrics,
      totalElapsedMs: stages.reduce((s, st) => s + st.elapsedMs, 0),
      totalCostUsd: stages.reduce((s, st) => s + st.costUsd, 0) || state.metrics.totalCostUsd,
    },
  };
}
