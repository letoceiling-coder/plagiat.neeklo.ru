// @ts-nocheck
import type { ConfigVersion, OptimizationConfigPatch, RollbackResult } from "../shared/types/adaptive-optimization.types";
import {
  getActiveConfigVersion,
  getBaselineSnapshot,
  listConfigVersions,
  replaceConfigVersions,
  saveBaselineSnapshot,
  saveConfigVersion,
} from "./optimization-store";
import { appendHistoryEntry } from "./optimization-history";
import { getCandidate } from "./optimization-store";

function applyPatch(snapshot: Record<string, unknown>, patch: OptimizationConfigPatch): Record<string, unknown> {
  const keyMap: Record<string, string> = {
    prompt: "prompt",
    model: "model",
    token_budget: "tokenBudget",
    length_planner: "lengthPlanner",
    context_compression: "contextCompression",
    citation_strategy: "citationStrategy",
    terminology_strategy: "terminologyStrategy",
    academic_style_strategy: "academicStyleStrategy",
  };
  const key = keyMap[patch.dimension] ?? patch.dimension;
  return { ...snapshot, [key]: patch.to };
}

export function applyApprovedCandidate(
  candidateId: string,
  approvedBy?: string
): ConfigVersion {
  const candidate = getCandidate(candidateId);
  if (!candidate) throw new Error("Candidate not found");
  if (candidate.status !== "approved") throw new Error("Candidate must be approved first");

  const versions = listConfigVersions();
  const nextVersion = versions.length ? Math.max(...versions.map((v) => v.version)) + 1 : 1;
  const current = getActiveConfigVersion();
  const snapshot = applyPatch(current?.snapshot ?? getBaselineSnapshot(), candidate.decision.patch);

  const version: ConfigVersion = {
    version: nextVersion,
    status: "active",
    patches: [candidate.decision.patch],
    candidateId,
    approvedAt: new Date().toISOString(),
    approvedBy: approvedBy ?? "admin",
    snapshot,
  };

  saveConfigVersion(version);
  saveBaselineSnapshot(snapshot);

  appendHistoryEntry({
    id: `hist-${Date.now()}`,
    at: version.approvedAt,
    action: "approve",
    summary: `Config v${nextVersion} activated: ${candidate.decision.patch.dimension}`,
    candidateId,
    version: nextVersion,
    details: { patch: candidate.decision.patch },
  });

  return version;
}

export function rollbackToVersion(targetVersion?: number): RollbackResult {
  const versions = listConfigVersions();
  const active = getActiveConfigVersion();

  if (!active && !targetVersion) {
    return {
      ok: false,
      fromVersion: 0,
      toVersion: 0,
      restoredPatches: [],
      message: "No active config version to rollback",
    };
  }

  const fromVersion = active?.version ?? 0;
  let target: ConfigVersion | undefined;

  if (targetVersion != null) {
    target = versions.find((v) => v.version === targetVersion);
  } else {
    const sorted = [...versions].sort((a, b) => b.version - a.version);
    target = sorted.find((v) => v.version < fromVersion && v.status !== "rolled_back");
  }

  if (!target) {
    return {
      ok: false,
      fromVersion,
      toVersion: 0,
      restoredPatches: [],
      message: "No previous version available for rollback",
    };
  }

  const updated = versions.map((v) => {
    if (v.version === fromVersion && v.status === "active") return { ...v, status: "rolled_back" as const };
    if (v.version === target!.version) return { ...v, status: "active" as const };
    if (v.status === "active") return { ...v, status: "superseded" as const };
    return v;
  });
  replaceConfigVersions(updated);
  saveBaselineSnapshot(target.snapshot);

  appendHistoryEntry({
    id: `hist-${Date.now()}`,
    at: new Date().toISOString(),
    action: "rollback",
    summary: `Rollback v${fromVersion} → v${target.version}`,
    version: target.version,
    details: { fromVersion, toVersion: target.version },
  });

  return {
    ok: true,
    fromVersion,
    toVersion: target.version,
    restoredPatches: target.patches,
    message: `Rolled back from v${fromVersion} to v${target.version}`,
  };
}
