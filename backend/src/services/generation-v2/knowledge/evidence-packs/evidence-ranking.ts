// @ts-nocheck
import { jaccardSimilarity } from "../normalization/normalize-utils";

/** Rank evidence item — no semantic/embeddings (Phase 1C.3). */
export function rankEvidenceScore(input: {
  topic: string;
  claimText: string;
  excerpt: string;
  matchScore: number;
  sourceScore: number;
  claimConfidence: number;
}): number {
  const lexical = jaccardSimilarity(input.topic, `${input.claimText} ${input.excerpt}`);
  const raw =
    0.3 * lexical + 0.3 * input.matchScore + 0.2 * (input.sourceScore / 100) + 0.2 * input.claimConfidence;
  return Math.round(Math.min(1, Math.max(0, raw)) * 1000) / 1000;
}

export function rankClaims<T extends { id: string; text: string; confidence: number }>(
  topic: string,
  claims: T[],
  sourceScore: number
): Array<T & { rankScore: number }> {
  return claims
    .map((c) => ({
      ...c,
      rankScore: rankEvidenceScore({
        topic,
        claimText: c.text,
        excerpt: c.text,
        matchScore: 0.85,
        sourceScore,
        claimConfidence: c.confidence,
      }),
    }))
    .sort((a, b) => b.rankScore - a.rankScore);
}
