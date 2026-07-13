// @ts-nocheck
import type { SourceCandidate } from "../../../generation/types";
import { computeDiscoveryScore, type ScoreContext } from "./source-score";
import type { ScoredSourceCandidate } from "../../shared/types/sources.types";

export function rankCandidates(
  candidates: SourceCandidate[],
  ctx: ScoreContext,
  passId?: string
): ScoredSourceCandidate[] {
  const scored = candidates.map((c) => {
    const { discoveryScore, relevanceScore } = computeDiscoveryScore(c, ctx);
    return {
      provider: c.provider,
      sourceType: c.sourceType,
      title: c.title,
      authors: c.authors,
      year: c.year,
      publisher: c.publisher,
      url: c.url,
      externalId: c.externalId,
      metadata: c.metadata,
      discoveryScore,
      relevanceScore,
      rank: 0,
      passId,
    };
  });

  scored.sort((a, b) => b.discoveryScore - a.discoveryScore || b.relevanceScore - a.relevanceScore);
  return scored.map((s, i) => ({ ...s, rank: i + 1 }));
}
