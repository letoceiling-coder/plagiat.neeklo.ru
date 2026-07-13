// @ts-nocheck
import type { QualityReport } from "../shared/types/writer-quality.types";
import { WRITER_QUALITY_PHASE } from "./writer-quality.constants";
import { buildQualityMetricsSummary } from "./quality-metrics";
import { getLastBenchmark, getRegressionHistoryFromDisk } from "./regression-store";
import { checkPromptRegression } from "./prompt-regression";

export function buildQualityReport(): QualityReport {
  const prompt = checkPromptRegression();
  return {
    generatedAt: new Date().toISOString(),
    lastBenchmark: getLastBenchmark(),
    regressionHistory: getRegressionHistoryFromDisk(),
    metrics: buildQualityMetricsSummary(),
    promptRegressionOk: prompt.ok,
    phase: WRITER_QUALITY_PHASE,
  };
}
