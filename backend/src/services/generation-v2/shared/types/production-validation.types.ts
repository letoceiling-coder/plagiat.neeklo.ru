// @ts-nocheck
/** Phase 4B — Production Validation Suite types. */

export const PRODUCTION_VALIDATION_PHASE = "4B" as const;

export type ValidatorStatus = "pass" | "fail" | "warn" | "skip";

export interface ValidatorResult {
  id: string;
  name: string;
  status: ValidatorStatus;
  message: string;
  durationMs: number;
  details?: Record<string, unknown>;
}

export interface ResourceSnapshot {
  timestamp: string;
  memoryMb: number;
  heapUsedMb: number;
  cpuLoad1m: number;
  redisMemoryBytes: number | null;
  postgresLatencyMs: number | null;
}

export interface ResourceUsageSummary {
  memoryMb: { peak: number; avg: number; final: number };
  cpuPercent: { peak: number; avg: number };
  redis: { connected: boolean; memoryBytes: number | null; opsEstimate: number };
  postgresql: { connected: boolean; queryCount: number; avgLatencyMs: number | null };
}

export type ScenarioId = "topics-10" | "topics-50" | "topics-100" | "topics-1000";

export interface ScenarioResult {
  scenarioId: ScenarioId;
  label: string;
  topicCount: number;
  mode: "benchmark" | "load-simulation";
  costUsd: number;
  durationMs: number;
  errors: string[];
  errorCount: number;
  successRate: number;
  qualityScore: number;
  casesPassed: number;
  casesTotal: number;
  resources: ResourceUsageSummary;
  startedAt: string;
  finishedAt: string;
}

export interface FailureInjectionResult {
  id: string;
  name: string;
  injected: boolean;
  recovered: boolean;
  durationMs: number;
  message: string;
}

export interface StressTestResult {
  concurrency: number;
  iterations: number;
  successRate: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  errors: string[];
  durationMs: number;
}

export interface MemoryLeakTestResult {
  iterations: number;
  initialHeapMb: number;
  finalHeapMb: number;
  growthMb: number;
  growthPercent: number;
  leakSuspected: boolean;
  durationMs: number;
}

export interface RecoveryTestResult {
  checkpointModuleOk: boolean;
  resumePathOk: boolean;
  statePersistenceOk: boolean;
  message: string;
  durationMs: number;
}

export interface ValidationRunResult {
  runId: string;
  phase: typeof PRODUCTION_VALIDATION_PHASE;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  validators: ValidatorResult[];
  scenarios: ScenarioResult[];
  failureInjection: FailureInjectionResult[];
  stressTest: StressTestResult;
  memoryLeakTest: MemoryLeakTestResult;
  recoveryTest: RecoveryTestResult;
  productionReady: boolean;
  readinessScore: number;
}

export interface ProductionReadinessReport {
  generatedAt: string;
  runId: string;
  productionReady: boolean;
  readinessScore: number;
  validatorsPassed: number;
  validatorsTotal: number;
  blockers: string[];
  warnings: string[];
  recommendations: string[];
}

export interface BottleneckAnalysis {
  generatedAt: string;
  runId: string;
  bottlenecks: Array<{ area: string; severity: "high" | "medium" | "low"; evidence: string; suggestion: string }>;
}

export interface FailureReport {
  generatedAt: string;
  runId: string;
  validatorFailures: ValidatorResult[];
  scenarioErrors: Array<{ scenarioId: ScenarioId; errors: string[] }>;
  injectionResults: FailureInjectionResult[];
  totalErrors: number;
}

export interface CostReport {
  generatedAt: string;
  runId: string;
  totalCostUsd: number;
  byScenario: Array<{ scenarioId: ScenarioId; costUsd: number; costPerTopic: number }>;
  projectedMonthlyUsd: number | null;
}

export interface QualityReport {
  generatedAt: string;
  runId: string;
  avgQualityScore: number;
  byScenario: Array<{ scenarioId: ScenarioId; qualityScore: number; successRate: number }>;
  regressionDelta: number | null;
}

export interface PerformanceReport {
  generatedAt: string;
  runId: string;
  byScenario: Array<{
    scenarioId: ScenarioId;
    durationMs: number;
    msPerTopic: number;
    memoryPeakMb: number;
    cpuPeak: number;
  }>;
  stressTest: StressTestResult;
}

export interface RegressionDashboardData {
  phase: typeof PRODUCTION_VALIDATION_PHASE;
  lastRun: ValidationRunResult | null;
  history: Array<{ runId: string; at: string; readinessScore: number; avgQuality: number }>;
}

export interface CostDashboardData {
  phase: typeof PRODUCTION_VALIDATION_PHASE;
  totalCostUsd: number;
  byScenario: CostReport["byScenario"];
  lastUpdated: string | null;
}

export interface LatencyDashboardData {
  phase: typeof PRODUCTION_VALIDATION_PHASE;
  byScenario: PerformanceReport["byScenario"];
  stressP95Ms: number | null;
}

export interface QualityDashboardData {
  phase: typeof PRODUCTION_VALIDATION_PHASE;
  avgQualityScore: number;
  byScenario: QualityReport["byScenario"];
  lastBenchmarkAvg: number | null;
}

export interface ProductionValidationOverview {
  phase: typeof PRODUCTION_VALIDATION_PHASE;
  lastRun: ValidationRunResult | null;
  productionReady: boolean;
  readinessScore: number;
  scenarios: ScenarioId[];
}

export interface ProductionValidationFullAudit {
  generatedAt: string;
  phase: typeof PRODUCTION_VALIDATION_PHASE;
  overview: ProductionValidationOverview;
  lastRun: ValidationRunResult | null;
  productionReadiness: ProductionReadinessReport;
  bottlenecks: BottleneckAnalysis;
  failures: FailureReport;
  cost: CostReport;
  quality: QualityReport;
  performance: PerformanceReport;
  dashboards: {
    regression: RegressionDashboardData;
    cost: CostDashboardData;
    latency: LatencyDashboardData;
    quality: QualityDashboardData;
  };
}
