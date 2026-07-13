// @ts-nocheck
import type { EvidenceDiversityReport } from "../../shared/types/research-readiness.types";

export function computeEvidenceDiversity(
  evidence: Array<{ matchMethod?: string; sourceId: string }>,
  claims: Array<{ type?: string }>,
  sources: Array<{ id: string; provider: string }>
): EvidenceDiversityReport {
  const evidenceTypeCounts: Record<string, number> = {};
  const providers = new Set<string>();
  const claimTypes = new Set<string>();

  for (const ev of evidence) {
    const kind = ev.matchMethod ?? "unknown";
    evidenceTypeCounts[kind] = (evidenceTypeCounts[kind] ?? 0) + 1;
    const src = sources.find((s) => s.id === ev.sourceId);
    if (src) providers.add(src.provider);
  }

  for (const c of claims) {
    if (c.type) claimTypes.add(c.type);
  }

  const uniqueEvidenceTypes = Object.keys(evidenceTypeCounts).length;
  const uniqueProviders = providers.size;
  const uniqueClaimTypes = claimTypes.size || 1;

  const typeScore = Math.min(1, uniqueEvidenceTypes / 3);
  const providerScore = Math.min(1, uniqueProviders / Math.max(2, sources.length * 0.5));
  const claimTypeScore = Math.min(1, uniqueClaimTypes / 4);
  const score = Math.round(((typeScore + providerScore + claimTypeScore) / 3) * 100);

  return {
    score,
    uniqueEvidenceTypes,
    uniqueProviders,
    uniqueClaimTypes,
    evidenceTypeCounts,
  };
}
