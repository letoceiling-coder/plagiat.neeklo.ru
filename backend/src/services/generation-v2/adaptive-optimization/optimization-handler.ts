// @ts-nocheck
import type {
  DecisionEngineReport,
  OptimizationCandidate,
  RollbackResult,
} from "../shared/types/adaptive-optimization.types";
import { runAnalysis } from "./analysis-engine";
import { generateDecisions } from "./decision-engine";
import { runSimulationsForDecisions } from "./simulation-engine";
import {
  approveCandidate,
  createCandidateFromSimulation,
  listAllCandidates,
  listPendingCandidates,
  rejectCandidate,
} from "./candidate-manager";
import { applyApprovedCandidate, rollbackToVersion } from "./rollback-engine";
import {
  getConfigVersionsResponse,
  getOptimizationDashboard,
  getOptimizationOverview,
  getSimulationsResponse,
} from "./optimization-dashboard";
import { getOptimizationHistory } from "./optimization-history";
import { appendHistoryEntry } from "./optimization-history";
import { setMeta } from "./optimization-store";

export function getAdaptiveOptimizationOverview() {
  return getOptimizationOverview();
}

export function getAdaptiveOptimizationDashboard() {
  return getOptimizationDashboard();
}

export function getAdaptiveOptimizationHistory(limit?: number) {
  return { history: getOptimizationHistory(limit ?? 100) };
}

export function getAdaptiveOptimizationCandidates() {
  return { candidates: listAllCandidates() };
}

export function getAdaptiveOptimizationPendingCandidates() {
  return { candidates: listPendingCandidates() };
}

export function getAdaptiveOptimizationSimulations(limit?: number) {
  return getSimulationsResponse(limit);
}

export function getAdaptiveOptimizationConfigVersions() {
  return getConfigVersionsResponse();
}

export async function runOptimizationCycle(options?: {
  skipBenchmarkRun?: boolean;
  dryRun?: boolean;
}): Promise<DecisionEngineReport> {
  const analysis = runAnalysis();
  const decisions = generateDecisions(analysis);

  appendHistoryEntry({
    id: `hist-${Date.now()}`,
    at: new Date().toISOString(),
    action: "cycle",
    summary: `Optimization cycle: ${decisions.length} decisions generated`,
    details: { insights: analysis.insights },
  });

  const simulations = await runSimulationsForDecisions(decisions, analysis, {
    skipBenchmarkRun: options?.skipBenchmarkRun,
  });

  const candidates: OptimizationCandidate[] = [];
  if (!options?.dryRun) {
    for (let i = 0; i < decisions.length; i++) {
      const sim = simulations[i];
      if (!sim?.passed) continue;
      const c = createCandidateFromSimulation(decisions[i], sim);
      if (c) candidates.push(c);
    }
  }

  setMeta({ lastCycleAt: new Date().toISOString() });

  return {
    generatedAt: new Date().toISOString(),
    analysis,
    decisions,
    simulations,
    candidates,
  };
}

export function getDecisionEngineReport(): DecisionEngineReport {
  const analysis = runAnalysis();
  return {
    generatedAt: new Date().toISOString(),
    analysis,
    decisions: generateDecisions(analysis),
    simulations: [],
    candidates: listPendingCandidates(),
  };
}

export function approveOptimizationCandidate(
  candidateId: string,
  approvedBy?: string,
  note?: string
) {
  const candidate = approveCandidate(candidateId, approvedBy, note);
  const version = applyApprovedCandidate(candidateId, approvedBy);
  return { ok: true, candidate, version };
}

export function rejectOptimizationCandidate(
  candidateId: string,
  rejectedBy?: string,
  note?: string
) {
  const candidate = rejectCandidate(candidateId, rejectedBy, note);
  return { ok: true, candidate };
}

export function rollbackOptimization(targetVersion?: number): RollbackResult {
  return rollbackToVersion(targetVersion);
}

export function getSimulationReport(limit = 20) {
  const sims = getSimulationsResponse(limit).simulations;
  const passed = sims.filter((s) => s.passed).length;
  return {
    total: sims.length,
    passed,
    failed: sims.length - passed,
    simulations: sims,
  };
}
