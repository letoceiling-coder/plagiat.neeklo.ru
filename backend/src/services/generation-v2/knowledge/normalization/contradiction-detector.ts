// @ts-nocheck
import { jaccardSimilarity } from "./normalize-utils";
import type { ClaimRecord } from "./claim-merger";

export interface ContradictionRecord {
  claimAId: string;
  claimBId: string;
  reason: string;
  severity: "high" | "medium" | "low";
}

const OPPOSITE_PATTERNS: Array<[RegExp, RegExp]> = [
  [/повышает|увеличивает|рост|улучша/i, /снижает|уменьшает|падение|ухудша/i],
  [/эффективн/i, /неэффективн/i],
  [/подтвержда/i, /опроверг/i],
  [/positive|increase/i, /decrease|decline/i],
];

export function detectContradictions(claims: ClaimRecord[]): ContradictionRecord[] {
  const out: ContradictionRecord[] = [];

  for (let i = 0; i < claims.length; i++) {
    for (let j = i + 1; j < claims.length; j++) {
      const a = claims[i];
      const b = claims[j];
      if (a.polarity === "contradicts" || b.polarity === "contradicts") {
        out.push({ claimAId: a.id, claimBId: b.id, reason: "explicit_polarity", severity: "high" });
        continue;
      }

      const sim = jaccardSimilarity(a.text, b.text);
      if (sim < 0.35) continue;

      for (const [pos, neg] of OPPOSITE_PATTERNS) {
        const aPos = pos.test(a.text);
        const bNeg = neg.test(b.text);
        const aNeg = neg.test(a.text);
        const bPos = pos.test(b.text);
        if ((aPos && bNeg) || (aNeg && bPos)) {
          out.push({ claimAId: a.id, claimBId: b.id, reason: "semantic_opposition", severity: sim > 0.5 ? "high" : "medium" });
          break;
        }
      }
    }
  }

  return out;
}
