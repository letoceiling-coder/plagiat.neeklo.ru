// @ts-nocheck
import type {
  BottleneckAnalysis,
  CostDashboardData,
  CostReport,
  FailureReport,
  LatencyDashboardData,
  PerformanceReport,
  ProductionReadinessReport,
  ProductionValidationFullAudit,
  ProductionValidationOverview,
  QualityDashboardData,
  QualityReport,
  RegressionDashboardData,
  ValidationRunResult,
} from "../shared/types/production-validation.types";
import { PRODUCTION_VALIDATION_PHASE } from "./production-validation.constants";
import { getLastValidationRun, getValidationHistory } from "./validation-store";

function avgQuality(run: ValidationRunResult | null): number {
  if (!run?.scenarios.length) return 0;
  return Math.round((run.scenarios.reduce((s, c) => s + c.qualityScore, 0) / run.scenarios.length) * 10) / 10;
}

export function buildProductionReadinessReport(run: ValidationRunResult): ProductionReadinessReport {
  const blockers = run.validators.filter((v) => v.status === "fail").map((v) => `${v.name}: ${v.message}`);
  const warnings = run.validators.filter((v) => v.status === "warn" || v.status === "skip").map((v) => `${v.name}: ${v.message}`);

  if (run.memoryLeakTest.leakSuspected) {
    warnings.push(`Memory leak suspected: +${run.memoryLeakTest.growthMb}MB (${run.memoryLeakTest.growthPercent}%)`);
  }
  if (run.stressTest.successRate < 90) {
    warnings.push(`Stress test success rate ${run.stressTest.successRate}% below 90%`);
  }
  if (!run.recoveryTest.checkpointModuleOk) {
    blockers.push("Checkpoint recovery module not verified");
  }

  const recommendations: string[] = [];
  if (blockers.some((b) => b.includes("Database"))) recommendations.push("Configure DATABASE_URL and start PostgreSQL");
  if (blockers.some((b) => b.includes("Redis"))) recommendations.push("Start Redis or set REDIS_URL");
  if (warnings.some((w) => w.includes("OpenRouter"))) recommendations.push("Set OPENROUTER_API_KEY for production LLM calls");
  if (run.scenarios.find((s) => s.scenarioId === "topics-1000")?.mode === "load-simulation") {
    recommendations.push("Run full E2E pipeline benchmark with DB for 1000-topic validation");
  }

  const validatorsPassed = run.validators.filter((v) => v.status === "pass").length;

  return {
    generatedAt: new Date().toISOString(),
    runId: run.runId,
    productionReady: run.productionReady,
    readinessScore: run.readinessScore,
    validatorsPassed,
    validatorsTotal: run.validators.length,
    blockers,
    warnings,
    recommendations,
  };
}

export function buildBottleneckAnalysis(run: ValidationRunResult): BottleneckAnalysis {
  const bottlenecks: BottleneckAnalysis["bottlenecks"] = [];

  const slowest = [...run.scenarios].sort((a, b) => b.durationMs - a.durationMs)[0];
  if (slowest) {
    bottlenecks.push({
      area: "Scenario duration",
      severity: slowest.durationMs > 120_000 ? "high" : "medium",
      evidence: `${slowest.label}: ${slowest.durationMs}ms (${Math.round(slowest.durationMs / slowest.topicCount)}ms/topic)`,
      suggestion: slowest.scenarioId === "topics-1000" ? "Use worker concurrency and batching for high volume" : "Optimize writer RPM / parallel sections",
    });
  }

  if (run.stressTest.p95LatencyMs > 5000) {
    bottlenecks.push({
      area: "Concurrent writer latency",
      severity: "high",
      evidence: `Stress p95 ${run.stressTest.p95LatencyMs}ms at concurrency ${run.stressTest.concurrency}`,
      suggestion: "Increase LLM runtime pool or reduce concurrent section writes",
    });
  }

  const memPeak = Math.max(...run.scenarios.map((s) => s.resources.memoryMb.peak), 0);
  if (memPeak > 512) {
    bottlenecks.push({
      area: "Memory",
      severity: memPeak > 1024 ? "high" : "medium",
      evidence: `Peak RSS ${memPeak}MB during scenarios`,
      suggestion: "Enable streaming context compression; cap in-memory chapter buffers",
    });
  }

  const dbFail = run.validators.find((v) => v.id === "database" && v.status === "fail");
  if (dbFail) {
    bottlenecks.push({
      area: "PostgreSQL",
      severity: "high",
      evidence: dbFail.message,
      suggestion: "Fix DATABASE_URL connectivity before production E2E",
    });
  }

  const redisFail = run.validators.find((v) => v.id === "redis" && v.status === "fail");
  if (redisFail) {
    bottlenecks.push({
      area: "Redis / BullMQ",
      severity: "medium",
      evidence: redisFail.message,
      suggestion: "Redis required for queue workers and source discovery cache",
    });
  }

  if (bottlenecks.length === 0) {
    bottlenecks.push({
      area: "None critical",
      severity: "low",
      evidence: "No dominant bottleneck identified in this run",
      suggestion: "Monitor cost and p95 latency under real traffic",
    });
  }

  return { generatedAt: new Date().toISOString(), runId: run.runId, bottlenecks };
}

export function buildFailureReport(run: ValidationRunResult): FailureReport {
  const validatorFailures = run.validators.filter((v) => v.status === "fail");
  const scenarioErrors = run.scenarios
    .filter((s) => s.errors.length > 0 || s.errorCount > 0)
    .map((s) => ({ scenarioId: s.scenarioId, errors: s.errors.length ? s.errors : [`${s.errorCount} case failures`] }));

  const totalErrors =
    validatorFailures.length +
    scenarioErrors.reduce((n, s) => n + s.errors.length, 0) +
    run.failureInjection.filter((f) => !f.recovered).length +
    run.stressTest.errors.length;

  return {
    generatedAt: new Date().toISOString(),
    runId: run.runId,
    validatorFailures,
    scenarioErrors,
    injectionResults: run.failureInjection,
    totalErrors,
  };
}

export function buildCostReport(run: ValidationRunResult): CostReport {
  const byScenario = run.scenarios.map((s) => ({
    scenarioId: s.scenarioId,
    costUsd: s.costUsd,
    costPerTopic: s.topicCount ? Math.round((s.costUsd / s.topicCount) * 10000) / 10000 : 0,
  }));
  const totalCostUsd = Math.round(byScenario.reduce((n, s) => n + s.costUsd, 0) * 10000) / 10000;
  const perTopic100 = byScenario.find((s) => s.scenarioId === "topics-100")?.costPerTopic;

  return {
    generatedAt: new Date().toISOString(),
    runId: run.runId,
    totalCostUsd,
    byScenario,
    projectedMonthlyUsd: perTopic100 ? Math.round(perTopic100 * 500 * 100) / 100 : null,
  };
}

export function buildQualityReportPv(run: ValidationRunResult): QualityReport {
  const history = getValidationHistory();
  const prev = history[1];
  const currentAvg = avgQuality(run);

  return {
    generatedAt: new Date().toISOString(),
    runId: run.runId,
    avgQualityScore: currentAvg,
    byScenario: run.scenarios.map((s) => ({
      scenarioId: s.scenarioId,
      qualityScore: s.qualityScore,
      successRate: s.successRate,
    })),
    regressionDelta: prev ? Math.round((currentAvg - prev.avgQuality) * 10) / 10 : null,
  };
}

export function buildPerformanceReport(run: ValidationRunResult): PerformanceReport {
  return {
    generatedAt: new Date().toISOString(),
    runId: run.runId,
    byScenario: run.scenarios.map((s) => ({
      scenarioId: s.scenarioId,
      durationMs: s.durationMs,
      msPerTopic: s.topicCount ? Math.round(s.durationMs / s.topicCount) : 0,
      memoryPeakMb: s.resources.memoryMb.peak,
      cpuPeak: s.resources.cpuPercent.peak,
    })),
    stressTest: run.stressTest,
  };
}

export function buildRegressionDashboard(run: ValidationRunResult | null): RegressionDashboardData {
  return {
    phase: PRODUCTION_VALIDATION_PHASE,
    lastRun: run,
    history: getValidationHistory(),
  };
}

export function buildCostDashboard(run: ValidationRunResult | null): CostDashboardData {
  const cost = run ? buildCostReport(run) : null;
  return {
    phase: PRODUCTION_VALIDATION_PHASE,
    totalCostUsd: cost?.totalCostUsd ?? 0,
    byScenario: cost?.byScenario ?? [],
    lastUpdated: run?.finishedAt ?? null,
  };
}

export function buildLatencyDashboard(run: ValidationRunResult | null): LatencyDashboardData {
  const perf = run ? buildPerformanceReport(run) : null;
  return {
    phase: PRODUCTION_VALIDATION_PHASE,
    byScenario: perf?.byScenario ?? [],
    stressP95Ms: run?.stressTest.p95LatencyMs ?? null,
  };
}

export function buildQualityDashboard(run: ValidationRunResult | null): QualityDashboardData {
  const quality = run ? buildQualityReportPv(run) : null;
  const bench100 = run?.scenarios.find((s) => s.scenarioId === "topics-100");
  return {
    phase: PRODUCTION_VALIDATION_PHASE,
    avgQualityScore: quality?.avgQualityScore ?? 0,
    byScenario: quality?.byScenario ?? [],
    lastBenchmarkAvg: bench100?.qualityScore ?? null,
  };
}

export function getProductionValidationOverview(): ProductionValidationOverview {
  const lastRun = getLastValidationRun();
  return {
    phase: PRODUCTION_VALIDATION_PHASE,
    lastRun,
    productionReady: lastRun?.productionReady ?? false,
    readinessScore: lastRun?.readinessScore ?? 0,
    scenarios: ["topics-10", "topics-50", "topics-100", "topics-1000"],
  };
}

export function buildFullAudit(run: ValidationRunResult | null): ProductionValidationFullAudit {
  const lastRun = run ?? getLastValidationRun();
  const emptyRun = lastRun ?? ({
    runId: "none",
    phase: PRODUCTION_VALIDATION_PHASE,
    startedAt: "",
    finishedAt: "",
    durationMs: 0,
    validators: [],
    scenarios: [],
    failureInjection: [],
    stressTest: { concurrency: 0, iterations: 0, successRate: 0, avgLatencyMs: 0, p95LatencyMs: 0, errors: [], durationMs: 0 },
    memoryLeakTest: { iterations: 0, initialHeapMb: 0, finalHeapMb: 0, growthMb: 0, growthPercent: 0, leakSuspected: false, durationMs: 0 },
    recoveryTest: { checkpointModuleOk: false, resumePathOk: false, statePersistenceOk: false, message: "No run", durationMs: 0 },
    productionReady: false,
    readinessScore: 0,
  } as ValidationRunResult);

  return {
    generatedAt: new Date().toISOString(),
    phase: PRODUCTION_VALIDATION_PHASE,
    overview: getProductionValidationOverview(),
    lastRun,
    productionReadiness: buildProductionReadinessReport(emptyRun),
    bottlenecks: buildBottleneckAnalysis(emptyRun),
    failures: buildFailureReport(emptyRun),
    cost: buildCostReport(emptyRun),
    quality: buildQualityReportPv(emptyRun),
    performance: buildPerformanceReport(emptyRun),
    dashboards: {
      regression: buildRegressionDashboard(lastRun),
      cost: buildCostDashboard(lastRun),
      latency: buildLatencyDashboard(lastRun),
      quality: buildQualityDashboard(lastRun),
    },
  };
}
