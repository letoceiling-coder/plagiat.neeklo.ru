// @ts-nocheck
import { jaccardSimilarity, normalizeText, tokenSet } from "../normalization/normalize-utils";
import type { CoverageAnalysis } from "../../shared/types/evidence-pack.types";

export function analyzeCoverage(
  keyConcepts: string[],
  claims: Array<{ text: string }>,
  concepts: Array<{ label: string }>
): CoverageAnalysis {
  const coveredConcepts: string[] = [];
  const missingConcepts: string[] = [];
  const claimsPerConcept: Record<string, number> = {};

  const claimText = claims.map((c) => c.text).join(" ");
  const conceptLabels = concepts.map((c) => c.label);

  for (const kc of keyConcepts) {
    const norm = normalizeText(kc);
    let hits = 0;
    if (tokenSet(claimText).has(norm) || claimText.toLowerCase().includes(norm)) hits++;
    for (const cl of conceptLabels) {
      if (normalizeText(cl) === norm || jaccardSimilarity(cl, kc) >= 0.6) hits++;
    }
    claimsPerConcept[kc] = hits;
    if (hits > 0) coveredConcepts.push(kc);
    else missingConcepts.push(kc);
  }

  const ratio = keyConcepts.length ? coveredConcepts.length / keyConcepts.length : 1;

  return { ratio, coveredConcepts, missingConcepts, claimsPerConcept };
}
