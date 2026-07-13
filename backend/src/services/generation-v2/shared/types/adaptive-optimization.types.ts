// @ts-nocheck
/** Phase 5B — Adaptive Optimization Engine types. */

export const ADAPTIVE_OPTIMIZATION_PHASE = "5B" as const;

export type OptimizationDimension =
  | "prompt"
  | "model"
  | "token_budget"
  | "length_planner"
  | "context_compression"
  | "citation_strategy"
  | "terminology_strategy"
  | "academic_style_strategy";

export type CandidateStatus = "simulating" | "candidate" | "approved" | "rejected" | "rolled_back";
export type ConfigVersionStatus = "active" | "superseded" | "rolled_back";

export interface OptimizationConfigPatch {
  dimension: OptimizationDimension;
  from: string | number | Record<string, unknown>;
  to: string | number | Record<string, unknown>;
  rationale: string;
}

export interface OptimizationDecision {
  id: string;
  dimension: OptimizationDimension;
  action: string;
  patch: OptimizationConfigPatch;
  confidence: number;
  evidence: string[];
  createdAt: string;
}

export interface SimulationResult {
  simulationId: string;
  decisionId: string;
  goldenCases: number;
  baselineQuality: number;
  simulatedQuality: number;
  qualityDelta: number;
  baselineCostUsd: number;
  simulatedCostUsd: number;
  costDeltaPercent: number;
  passed: boolean;
  durationMs: number;
  finishedAt: string;
  details: Record<string, unknown>;
}

export interface OptimizationCandidate {
  id: string;
  decision: OptimizationDecision;
  simulation: SimulationResult;
  status: CandidateStatus;
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  reviewNote: string | null;
}

export interface ConfigVersion {
  version: number;
  status: ConfigVersionStatus;
  patches: OptimizationConfigPatch[];
  candidateId: string;
  approvedAt: string;
  approvedBy: string | null;
  snapshot: Record<string, unknown>;
}

export interface OptimizationHistoryEntry {
  id: string;
  at: string;
  action: "decision" | "simulation" | "candidate" | "approve" | "reject" | "rollback" | "cycle";
  summary: string;
  candidateId?: string;
  version?: number;
  details?: Record<string, unknown>;
}

export interface AnalysisReport {
  generatedAt: string;
  promptRanking: Array<{ label: string; score: number; samples: number }>;
  modelRanking: Array<{ label: string; score: number; avgCostUsd: number }>;
  topicStatistics: Array<{ topic: string; generations: number; avgQuality: number | null }>;
  qualityTrend: Array<{ date: string; value: number }>;
  costTrend: Array<{ date: string; value: number }>;
  regression: { deltaQuality: number | null; deltaCost: number | null };
  insights: string[];
}

export interface OptimizationDashboard {
  phase: typeof ADAPTIVE_OPTIMIZATION_PHASE;
  activeConfigVersion: number;
  candidatesPending: number;
  candidatesApproved: number;
  simulationsTotal: number;
  lastCycleAt: string | null;
  analysis: AnalysisReport | null;
  recentHistory: OptimizationHistoryEntry[];
}

export interface DecisionEngineReport {
  generatedAt: string;
  analysis: AnalysisReport;
  decisions: OptimizationDecision[];
  simulations: SimulationResult[];
  candidates: OptimizationCandidate[];
}

export interface RollbackResult {
  ok: boolean;
  fromVersion: number;
  toVersion: number;
  restoredPatches: OptimizationConfigPatch[];
  message: string;
}

export interface OptimizationOverview {
  phase: typeof ADAPTIVE_OPTIMIZATION_PHASE;
  activeConfigVersion: number;
  pendingCandidates: number;
  totalHistory: number;
  lastSimulationAt: string | null;
}
