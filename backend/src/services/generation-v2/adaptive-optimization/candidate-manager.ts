// @ts-nocheck
import type { OptimizationCandidate } from "../shared/types/adaptive-optimization.types";
import type { OptimizationDecision, SimulationResult } from "../shared/types/adaptive-optimization.types";
import { getCandidate, listCandidates, saveCandidate } from "./optimization-store";
import { appendHistoryEntry } from "./optimization-history";

function candidateId(): string {
  return `cand-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createCandidateFromSimulation(
  decision: OptimizationDecision,
  simulation: SimulationResult
): OptimizationCandidate | null {
  if (!simulation.passed) return null;

  const existing = listCandidates().find(
    (c) =>
      c.status === "candidate" &&
      c.decision.dimension === decision.dimension &&
      JSON.stringify(c.decision.patch.to) === JSON.stringify(decision.patch.to)
  );
  if (existing) return existing;

  const candidate: OptimizationCandidate = {
    id: candidateId(),
    decision,
    simulation,
    status: "candidate",
    createdAt: new Date().toISOString(),
    reviewedAt: null,
    reviewedBy: null,
    reviewNote: null,
  };

  saveCandidate(candidate);
  appendHistoryEntry({
    id: `hist-${Date.now()}`,
    at: candidate.createdAt,
    action: "candidate",
    summary: `Candidate created: ${decision.patch.dimension} → ${String(decision.patch.to)}`,
    candidateId: candidate.id,
    details: { qualityDelta: simulation.qualityDelta, costDeltaPercent: simulation.costDeltaPercent },
  });

  return candidate;
}

export function approveCandidate(
  candidateId: string,
  approvedBy?: string,
  note?: string
): OptimizationCandidate {
  const c = getCandidate(candidateId);
  if (!c) throw new Error("Candidate not found");
  if (c.status !== "candidate") throw new Error(`Cannot approve candidate in status ${c.status}`);

  const updated: OptimizationCandidate = {
    ...c,
    status: "approved",
    reviewedAt: new Date().toISOString(),
    reviewedBy: approvedBy ?? "admin",
    reviewNote: note ?? null,
  };
  saveCandidate(updated);
  return updated;
}

export function rejectCandidate(
  candidateId: string,
  rejectedBy?: string,
  note?: string
): OptimizationCandidate {
  const c = getCandidate(candidateId);
  if (!c) throw new Error("Candidate not found");
  if (c.status !== "candidate") throw new Error(`Cannot reject candidate in status ${c.status}`);

  const updated: OptimizationCandidate = {
    ...c,
    status: "rejected",
    reviewedAt: new Date().toISOString(),
    reviewedBy: rejectedBy ?? "admin",
    reviewNote: note ?? null,
  };
  saveCandidate(updated);

  appendHistoryEntry({
    id: `hist-${Date.now()}`,
    at: updated.reviewedAt!,
    action: "reject",
    summary: `Rejected: ${c.decision.patch.dimension}`,
    candidateId,
    details: { note },
  });

  return updated;
}

export function listPendingCandidates(): OptimizationCandidate[] {
  return listCandidates().filter((c) => c.status === "candidate");
}

export function listAllCandidates(): OptimizationCandidate[] {
  return listCandidates();
}
