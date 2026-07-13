// @ts-nocheck
import type { EvidencePackV2 } from "../../shared/types/evidence-pack.types";

export function computeCitationCoverage(
  claims: Array<{ id: string }>,
  packs: EvidencePackV2[]
): { ratio: number; score: number; claimsWithCitations: number; totalClaims: number } {
  const totalClaims = claims.length;
  if (!totalClaims) {
    return { ratio: 1, score: 100, claimsWithCitations: 0, totalClaims: 0 };
  }

  const citedClaimIds = new Set<string>();
  for (const pack of packs) {
    const sourceIds = new Set(pack.citations.map((c) => c.sourceId));
    for (const ev of pack.evidence) {
      if (sourceIds.has(ev.sourceId)) citedClaimIds.add(ev.claimId);
    }
    for (const c of pack.claims) {
      if (pack.citations.length > 0) citedClaimIds.add(c.id);
    }
  }

  const claimsWithCitations = claims.filter((c) => citedClaimIds.has(c.id)).length;
  const ratio = claimsWithCitations / totalClaims;
  return {
    ratio,
    score: Math.round(ratio * 100),
    claimsWithCitations,
    totalClaims,
  };
}
