// @ts-nocheck
import type { IdMap } from "./normalize-utils";
import { normalizeText } from "./normalize-utils";

export interface EvidenceRecord {
  id: string;
  claimId: string;
  sourceId: string;
  excerpt: string;
  matchScore: number;
  matchMethod: string;
}

export interface EvidenceMergeResult {
  evidence: EvidenceRecord[];
  mergedCount: number;
}

/** Merge evidence rows after claim merge — dedupe by claim + excerpt prefix. */
export function mergeEvidence(evidence: EvidenceRecord[], claimIdMap: IdMap): EvidenceMergeResult {
  const seen = new Map<string, EvidenceRecord>();
  let mergedCount = 0;

  for (const ev of evidence) {
    const claimId = claimIdMap.get(ev.claimId) ?? ev.claimId;
    const key = `${claimId}::${normalizeText(ev.excerpt).slice(0, 120)}`;
    const existing = seen.get(key);
    if (existing) {
      mergedCount++;
      if (ev.matchScore > existing.matchScore) {
        seen.set(key, { ...ev, claimId, matchScore: ev.matchScore });
      }
      continue;
    }
    seen.set(key, { ...ev, claimId });
  }

  return { evidence: [...seen.values()], mergedCount };
}
