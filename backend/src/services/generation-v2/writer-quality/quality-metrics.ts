// @ts-nocheck
import type { QualityMetricsSummary } from "../shared/types/writer-quality.types";
import { GOLDEN_DATASET } from "./golden-dataset";
import { DIRECTIONS, WRITER_QUALITY_PHASE } from "./writer-quality.constants";
import { getLastBenchmark, getRegressionHistoryFromDisk } from "./regression-store";

export function buildQualityMetricsSummary(): QualityMetricsSummary {
  const history = getRegressionHistoryFromDisk();
  const last = getLastBenchmark() ?? (history.length ? null : null);
  const lastRecord = history[history.length - 1];

  return {
    totalRuns: history.length,
    lastRunId: last?.runId ?? lastRecord?.runId ?? null,
    lastAvgOverall: last?.avgOverall ?? lastRecord?.avgOverall ?? null,
    datasetSize: GOLDEN_DATASET.length,
    directions: DIRECTIONS.length,
    phase: WRITER_QUALITY_PHASE,
  };
}
