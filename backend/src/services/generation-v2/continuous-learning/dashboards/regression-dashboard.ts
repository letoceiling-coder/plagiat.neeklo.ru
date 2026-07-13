// @ts-nocheck
import type { RegressionDashboardData } from "../../shared/types/continuous-learning.types";
import { CONTINUOUS_LEARNING_PHASE } from "../continuous-learning.constants";
import { listLearningRecords } from "../learning-store";
import { getCostTrends, getQualityTrends } from "../statistics/trends-service";

export function getRegressionDashboard(): RegressionDashboardData {
  const qualityTrend = getQualityTrends();
  const costTrend = getCostTrends();
  const records = listLearningRecords();

  const delta = (points: { value: number }[]) => {
    if (points.length < 2) return null;
    return Math.round((points[points.length - 1].value - points[points.length - 2].value) * 1000) / 1000;
  };

  return {
    phase: CONTINUOUS_LEARNING_PHASE,
    qualityTrend,
    costTrend,
    regressionDeltaQuality: delta(qualityTrend),
    regressionDeltaCost: delta(costTrend),
    recordsTotal: records.length,
  };
}
