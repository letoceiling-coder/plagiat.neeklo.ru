// @ts-nocheck
import type { ClaimRecord } from "./claim-merger";

/** Boost confidence for merged claim groups; penalize contradicted claims. */
export function propagateConfidence(
  claims: ClaimRecord[],
  mergeGroups: Map<string, string[]>,
  contradictedClaimIds: Set<string>
): ClaimRecord[] {
  return claims.map((c) => {
    const members = mergeGroups.get(c.id);
    let confidence = c.confidence;

    if (members && members.length > 1) {
      const memberClaims = members.map((id) => claims.find((x) => x.id === id)).filter(Boolean) as ClaimRecord[];
      confidence = 1 - memberClaims.reduce((acc, m) => acc * (1 - m.confidence), 1);
      confidence = Math.min(0.98, confidence + (members.length - 1) * 0.04);
    }

    if (contradictedClaimIds.has(c.id)) {
      confidence = Math.max(0.15, confidence * 0.65);
    }

    return { ...c, confidence: Math.round(confidence * 1000) / 1000 };
  });
}
