// @ts-nocheck
import type { ProductionValidationFullAudit } from "../shared/types/production-validation.types";
import { buildFullAudit, buildProductionReadinessReport, buildBottleneckAnalysis, buildFailureReport, buildCostReport, buildQualityReportPv, buildPerformanceReport, getProductionValidationOverview } from "./report-builder";
import { getLastValidationRun } from "./validation-store";
import { runProductionValidationSuite, type RunValidationSuiteOptions } from "./validation-suite";
import { getRegressionDashboard, getCostDashboard, getLatencyDashboard, getQualityDashboard } from "./dashboards/regression-dashboard";

export function getProductionValidationOverviewResponse() {
  return getProductionValidationOverview();
}

export function getProductionValidationAudit(): ProductionValidationFullAudit {
  return buildFullAudit(getLastValidationRun());
}

export function getProductionReadinessReportResponse() {
  const run = getLastValidationRun();
  if (!run) return { generatedAt: new Date().toISOString(), message: "No validation run yet" };
  return buildProductionReadinessReport(run);
}

export function getBottleneckAnalysisResponse() {
  const run = getLastValidationRun();
  if (!run) return { generatedAt: new Date().toISOString(), bottlenecks: [] };
  return buildBottleneckAnalysis(run);
}

export function getFailureReportResponse() {
  const run = getLastValidationRun();
  if (!run) return { generatedAt: new Date().toISOString(), totalErrors: 0 };
  return buildFailureReport(run);
}

export function getCostReportResponse() {
  const run = getLastValidationRun();
  if (!run) return { generatedAt: new Date().toISOString(), totalCostUsd: 0, byScenario: [] };
  return buildCostReport(run);
}

export function getQualityReportResponse() {
  const run = getLastValidationRun();
  if (!run) return { generatedAt: new Date().toISOString(), avgQualityScore: 0, byScenario: [] };
  return buildQualityReportPv(run);
}

export function getPerformanceReportResponse() {
  const run = getLastValidationRun();
  if (!run) return { generatedAt: new Date().toISOString(), byScenario: [] };
  return buildPerformanceReport(run);
}

export async function runProductionValidation(options?: RunValidationSuiteOptions) {
  return runProductionValidationSuite(options);
}

export {
  getRegressionDashboard,
  getCostDashboard,
  getLatencyDashboard,
  getQualityDashboard,
};
