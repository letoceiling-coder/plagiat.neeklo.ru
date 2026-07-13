// @ts-nocheck
import type { WriterQualityOverview } from "../shared/types/writer-quality.types";
import { GOLDEN_DATASET } from "./golden-dataset";
import { DIRECTIONS, QUALITY_DIMENSIONS, WRITER_QUALITY_PHASE } from "./writer-quality.constants";
import { buildQualityMetricsSummary } from "./quality-metrics";
import { getLastBenchmark } from "./regression-store";
import { buildQualityReport } from "./quality-report";
import { runBenchmarkSuite, runRegressionSuite } from "./benchmark-suite";

export function getWriterQualityOverview(): WriterQualityOverview {
  return {
    phase: WRITER_QUALITY_PHASE,
    datasetSize: GOLDEN_DATASET.length,
    directions: DIRECTIONS,
    dimensions: [...QUALITY_DIMENSIONS],
    lastRun: getLastBenchmark(),
    metrics: buildQualityMetricsSummary(),
  };
}

export function getWriterQualityBenchmarksResponse() {
  return {
    dataset: GOLDEN_DATASET.map((c) => ({
      id: c.id,
      topic: c.topic,
      direction: c.direction,
      directionLabel: c.directionLabel,
      expectedReferencesCount: c.expectations.expectedReferencesCount,
      targetWords: c.expectations.targetWords,
    })),
    count: GOLDEN_DATASET.length,
  };
}

export async function runWriterQualityBenchmark(options?: { limit?: number }) {
  return runBenchmarkSuite(options);
}

export async function runWriterQualityRegression() {
  return runRegressionSuite();
}

export { buildQualityReport, getWriterQualityOverview as getOverview };
