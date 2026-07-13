// @ts-nocheck
import type { OptimizationDashboard, OptimizationOverview } from "../shared/types/adaptive-optimization.types";
import { ADAPTIVE_OPTIMIZATION_PHASE } from "./adaptive-optimization.constants";
import { runAnalysis } from "./analysis-engine";
import { listAllCandidates } from "./candidate-manager";
import { getOptimizationHistory } from "./optimization-history";
import {
  getActiveConfigVersion,
  getMeta,
  listConfigVersions,
  listSimulations,
} from "./optimization-store";

export function getOptimizationOverview(): OptimizationOverview {
  const candidates = listAllCandidates();
  const sims = listSimulations();
  const active = getActiveConfigVersion();

  return {
    phase: ADAPTIVE_OPTIMIZATION_PHASE,
    activeConfigVersion: active?.version ?? 0,
    pendingCandidates: candidates.filter((c) => c.status === "candidate").length,
    totalHistory: getOptimizationHistory(500).length,
    lastSimulationAt: sims[0]?.finishedAt ?? null,
  };
}

export function getOptimizationDashboard(): OptimizationDashboard {
  const candidates = listAllCandidates();
  const meta = getMeta();
  const active = getActiveConfigVersion();

  return {
    phase: ADAPTIVE_OPTIMIZATION_PHASE,
    activeConfigVersion: active?.version ?? 0,
    candidatesPending: candidates.filter((c) => c.status === "candidate").length,
    candidatesApproved: candidates.filter((c) => c.status === "approved").length,
    simulationsTotal: listSimulations().length,
    lastCycleAt: meta.lastCycleAt,
    analysis: runAnalysis(),
    recentHistory: getOptimizationHistory(20),
  };
}

export function getConfigVersionsResponse() {
  return {
    active: getActiveConfigVersion(),
    versions: listConfigVersions(),
  };
}

export function getSimulationsResponse(limit = 50) {
  return { simulations: listSimulations().slice(0, limit) };
}
