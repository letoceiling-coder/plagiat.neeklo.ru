// @ts-nocheck
export function computeEvidenceCoverage(
  claims: Array<{ id: string }>,
  evidence: Array<{ claimId: string }>
): { ratio: number; score: number; claimsWithEvidence: number; totalClaims: number } {
  const totalClaims = claims.length;
  if (!totalClaims) {
    return { ratio: 1, score: 100, claimsWithEvidence: 0, totalClaims: 0 };
  }

  const withEvidence = new Set<string>();
  for (const ev of evidence) {
    if (ev.claimId) withEvidence.add(ev.claimId);
  }

  const claimsWithEvidence = claims.filter((c) => withEvidence.has(c.id)).length;
  const ratio = claimsWithEvidence / totalClaims;
  return {
    ratio,
    score: Math.round(ratio * 100),
    claimsWithEvidence,
    totalClaims,
  };
}
