// @ts-nocheck
import type {
  CostDashboardData,
  LatencyDashboardData,
  QualityDashboardData,
  RegressionDashboardData,
} from "../shared/types/production-validation.types";
import {
  buildCostDashboard,
  buildLatencyDashboard,
  buildQualityDashboard,
  buildRegressionDashboard,
} from "../report-builder";
import { getLastValidationRun } from "../validation-store";

export function getRegressionDashboard(): RegressionDashboardData {
  return buildRegressionDashboard(getLastValidationRun());
}

export function getCostDashboard(): CostDashboardData {
  return buildCostDashboard(getLastValidationRun());
}

export function getLatencyDashboard(): LatencyDashboardData {
  return buildLatencyDashboard(getLastValidationRun());
}

export function getQualityDashboard(): QualityDashboardData {
  return buildQualityDashboard(getLastValidationRun());
}
