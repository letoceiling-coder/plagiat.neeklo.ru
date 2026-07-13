// @ts-nocheck
import type { SourceBalanceEntry, SourceBalanceReport } from "../../shared/types/research-readiness.types";

export function computeSourceBalance(
  sources: Array<{ id: string; title: string; provider: string }>,
  evidence: Array<{ sourceId: string; claimId: string }>
): SourceBalanceReport {
  if (!sources.length) {
    return {
      score: 0,
      balanceRatio: 0,
      dominantShare: 1,
      underrepresented: [],
      distribution: [],
    };
  }

  const counts = new Map<string, { claims: Set<string>; evidence: number }>();
  for (const s of sources) counts.set(s.id, { claims: new Set(), evidence: 0 });

  for (const ev of evidence) {
    const row = counts.get(ev.sourceId);
    if (!row) continue;
    row.evidence += 1;
    row.claims.add(ev.claimId);
  }

  const totalWeight = [...counts.values()].reduce((sum, r) => sum + r.evidence + r.claims.size, 0) || 1;
  const distribution: SourceBalanceEntry[] = sources.map((s) => {
    const row = counts.get(s.id)!;
    const weight = row.evidence + row.claims.size;
    return {
      sourceId: s.id,
      title: s.title,
      provider: s.provider,
      claimCount: row.claims.size,
      evidenceCount: row.evidence,
      share: weight / totalWeight,
    };
  });

  distribution.sort((a, b) => b.share - a.share);
  const dominantShare = distribution[0]?.share ?? 1;
  const idealShare = 1 / sources.length;
  const deviations = distribution.map((d) => Math.abs(d.share - idealShare));
  const avgDeviation = deviations.reduce((a, b) => a + b, 0) / deviations.length;
  const balanceRatio = Math.max(0, 1 - avgDeviation * sources.length);
  const score = Math.round(balanceRatio * 100);

  const underrepresented = distribution.filter((d) => d.share < idealShare * 0.4);

  return {
    score,
    balanceRatio,
    dominantShare,
    underrepresented,
    distribution,
  };
}
