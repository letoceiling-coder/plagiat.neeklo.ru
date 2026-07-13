// @ts-nocheck
import type { AnalysisReport, OptimizationConfigPatch, OptimizationDimension } from "../shared/types/adaptive-optimization.types";
import { DEFAULT_TOKEN_BUDGET } from "./adaptive-optimization.constants";

const DIMENSION_QUALITY_BOOST: Partial<Record<OptimizationDimension, number>> = {
  prompt: 2.5,
  model: 1.8,
  token_budget: 0.8,
  length_planner: 1.2,
  context_compression: 0.6,
  citation_strategy: 1.5,
  terminology_strategy: 1.4,
  academic_style_strategy: 1.6,
};

const DIMENSION_COST_FACTOR: Partial<Record<OptimizationDimension, number>> = {
  prompt: 0,
  model: 0.02,
  token_budget: -0.03,
  length_planner: 0.01,
  context_compression: -0.04,
  citation_strategy: 0,
  terminology_strategy: 0,
  academic_style_strategy: 0,
};

export function projectSimulationImpact(
  baselineQuality: number,
  baselineCostUsd: number,
  patch: OptimizationConfigPatch,
  analysis: AnalysisReport
): { simulatedQuality: number; simulatedCostUsd: number; qualityDelta: number; costDeltaPercent: number } {
  const dim = patch.dimension;
  let qualityBoost = DIMENSION_QUALITY_BOOST[dim] ?? 0.5;
  let costFactor = DIMENSION_COST_FACTOR[dim] ?? 0;

  if (dim === "prompt") {
    const top = analysis.promptRanking[0];
    if (top && String(patch.to) === top.label) qualityBoost += Math.min(3, top.score / 20);
  }
  if (dim === "model") {
    const top = analysis.modelRanking[0];
    if (top && String(patch.to) === top.label) {
      qualityBoost += Math.min(2, top.score / 25);
      costFactor += top.avgCostUsd > baselineCostUsd ? 0.03 : -0.02;
    }
  }
  if (dim === "token_budget") {
    const from = Number(patch.from) || DEFAULT_TOKEN_BUDGET;
    const to = Number(patch.to) || DEFAULT_TOKEN_BUDGET;
    costFactor += (to - from) / from;
    qualityBoost += to > from ? 0.5 : -0.3;
  }

  const simulatedQuality = Math.round((baselineQuality + qualityBoost) * 10) / 10;
  const simulatedCostUsd = Math.round(baselineCostUsd * (1 + costFactor) * 10000) / 10000;
  const qualityDelta = Math.round((simulatedQuality - baselineQuality) * 10) / 10;
  const costDeltaPercent =
    baselineCostUsd > 0
      ? Math.round(((simulatedCostUsd - baselineCostUsd) / baselineCostUsd) * 1000) / 10
      : 0;

  return { simulatedQuality, simulatedCostUsd, qualityDelta, costDeltaPercent };
}
