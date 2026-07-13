// @ts-nocheck
import type { SourceCandidate } from "../../../generation/types";
import { env } from "../../../../config/env";
import {
  isTopicallyGroundedSource,
  russianSourceScore,
  topicRelevanceScore,
} from "../../adapters/source-scoring.adapter";

export interface ScoreContext {
  topic: string;
  domain: string;
  companyQuery?: string;
}

export function computeDiscoveryScore(c: SourceCandidate, ctx: ScoreContext): {
  discoveryScore: number;
  relevanceScore: number;
} {
  const excerpt = (c.metadata?.excerpt as string | undefined) ?? "";
  let discoveryScore = russianSourceScore({
    title: c.title,
    url: c.url ?? null,
    publisher: c.publisher ?? null,
    authors: c.authors,
    provider: c.provider,
    parsedExcerpt: excerpt,
  });

  const relevanceScore = topicRelevanceScore(ctx.topic, ctx.domain, c.title, excerpt);
  discoveryScore += relevanceScore * 4;

  if (c.year != null && c.year >= env.genSourceYearMin && c.year <= env.genSourceYearMax) {
    discoveryScore += 5;
  }

  if (ctx.companyQuery) {
    const blob = `${c.title} ${excerpt}`.toLowerCase();
    if (blob.includes(ctx.companyQuery.toLowerCase())) discoveryScore += 8;
  }

  if (/cyberleninka|elibrary|audit-it|klerk|consultant|garant|pravo\.gov/i.test(c.url ?? "")) {
    discoveryScore += 3;
  }

  discoveryScore = Math.min(100, Math.max(0, Math.round(discoveryScore)));

  return { discoveryScore, relevanceScore };
}

export function filterByRelevance(candidates: SourceCandidate[], topic: string): SourceCandidate[] {
  return candidates.filter((c) =>
    isTopicallyGroundedSource(c.title, (c.metadata?.excerpt as string | undefined) ?? "", topic)
  );
}
