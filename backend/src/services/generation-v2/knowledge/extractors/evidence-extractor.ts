// @ts-nocheck
import { randomUUID } from "crypto";
import type { KnowledgeClaim, KnowledgeEvidence } from "../../shared/types/knowledge.types";

function bestExcerpt(claimText: string, excerpt: string): { excerpt: string; score: number } {
  const lower = excerpt.toLowerCase();
  const claimWords = claimText.toLowerCase().split(/\s+/).filter((w) => w.length > 4);
  if (!claimWords.length) {
    return { excerpt: excerpt.slice(0, 300), score: 0.4 };
  }

  const sentences = excerpt.split(/(?<=[.!?])\s+/).filter((s) => s.length > 20);
  let best = { excerpt: excerpt.slice(0, 300), score: 0.35 };

  for (const s of sentences) {
    const sl = s.toLowerCase();
    let hits = 0;
    for (const w of claimWords) {
      if (sl.includes(w)) hits++;
    }
    const score = Math.min(0.98, 0.4 + (hits / Math.max(1, claimWords.length)) * 0.55);
    if (score > best.score) best = { excerpt: s.slice(0, 700), score };
  }

  if (lower.includes(claimText.slice(0, 40).toLowerCase())) {
    return { excerpt: claimText.slice(0, 700), score: 0.95 };
  }

  return best;
}

export function extractEvidence(claims: KnowledgeClaim[], excerpt: string): KnowledgeEvidence[] {
  if (!excerpt) return [];

  return claims.map((claim) => {
    const { excerpt: evExcerpt, score } = bestExcerpt(claim.text, excerpt);
    return {
      id: randomUUID(),
      claimId: claim.id,
      excerpt: evExcerpt,
      matchScore: score,
      matchMethod: (score >= 0.9 ? "exact_quote" : "lexical") as KnowledgeEvidence["matchMethod"],
    };
  });
}
