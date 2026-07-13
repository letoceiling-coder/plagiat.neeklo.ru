// @ts-nocheck
import type { IdMap } from "./normalize-utils";
import { jaccardSimilarity, normalizeText } from "./normalize-utils";

export interface ClaimRecord {
  id: string;
  text: string;
  type: string;
  polarity: string;
  confidence: number;
  sourceId: string | null;
}

export interface ClaimMergeResult {
  claims: ClaimRecord[];
  idMap: IdMap;
  mergedCount: number;
  mergeGroups: Map<string, string[]>;
}

/** Merge near-duplicate claims (same source or cross-source). */
export function mergeClaims(claims: ClaimRecord[]): ClaimMergeResult {
  const idMap: IdMap = new Map();
  const mergeGroups = new Map<string, string[]>();
  const used = new Set<string>();
  const out: ClaimRecord[] = [];
  let mergedCount = 0;

  for (let i = 0; i < claims.length; i++) {
    if (used.has(claims[i].id)) continue;
    const group = [claims[i]];
    used.add(claims[i].id);

    for (let j = i + 1; j < claims.length; j++) {
      if (used.has(claims[j].id)) continue;
      const sim = jaccardSimilarity(claims[i].text, claims[j].text);
      const sameNorm = normalizeText(claims[i].text) === normalizeText(claims[j].text);
      if (sim >= 0.68 || sameNorm) {
        group.push(claims[j]);
        used.add(claims[j].id);
        mergedCount++;
      }
    }

    const canonical = group.reduce((best, c) => (c.confidence > best.confidence ? c : best), group[0]);
    for (const c of group) idMap.set(c.id, canonical.id);
    mergeGroups.set(canonical.id, group.map((c) => c.id));
    out.push({
      ...canonical,
      text: group.reduce((t, c) => (c.text.length > t.length ? c.text : t), canonical.text),
      confidence: Math.max(...group.map((c) => c.confidence)),
    });
  }

  return { claims: out, idMap, mergedCount, mergeGroups };
}
