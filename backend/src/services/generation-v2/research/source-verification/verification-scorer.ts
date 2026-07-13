// @ts-nocheck
import { env } from "../../../../config/env";
import type { ScoreBreakdown, SourceVerificationV2 } from "../../shared/types/verification.types";
import { topicRelevanceScore } from "../../adapters/verification.adapter";
import {
  MIN_EXCERPT_LEN,
  MIN_SOURCE_SCORE,
  MIN_TOPIC_RELEVANCE,
  SOURCE_SCORE_WEIGHTS,
} from "./verification-constants";

export function excerptQualityScore(excerpt: string): number {
  if (!excerpt || excerpt.length < MIN_EXCERPT_LEN) return Math.max(0, Math.round((excerpt.length / MIN_EXCERPT_LEN) * 30));
  return Math.min(100, Math.round(40 + (excerpt.length / 800) * 60));
}

export function recencyScore(year: number | null): number {
  if (year == null) return 50;
  const max = env.genSourceYearMax;
  const min = env.genSourceYearMin;
  if (year >= min && year <= max) return 100;
  if (year < min) return Math.max(20, 100 - (min - year) * 8);
  return Math.max(30, 100 - (year - max) * 10);
}

export function computeScoreBreakdown(input: {
  doiConfidence: number;
  excerpt: string;
  topic: string;
  domain: string;
  title: string;
  journalScore: number;
  publisherScore: number;
  authorScore: number;
  citationScore: number;
  year: number | null;
}): ScoreBreakdown {
  const relevanceRaw = topicRelevanceScore(input.topic, input.domain, input.title, input.excerpt);
  return {
    doiConfidence: Math.round(input.doiConfidence * 100),
    excerptQuality: excerptQualityScore(input.excerpt),
    topicRelevance: Math.round(relevanceRaw * 10),
    journalQuality: input.journalScore,
    publisherScore: input.publisherScore,
    authorScore: input.authorScore,
    citationCount: input.citationScore,
    recency: recencyScore(input.year),
  };
}

export function compositeSourceScore(breakdown: ScoreBreakdown): number {
  const w = SOURCE_SCORE_WEIGHTS;
  const raw =
    breakdown.doiConfidence * w.doiConfidence +
    breakdown.excerptQuality * w.excerptQuality +
    breakdown.topicRelevance * w.topicRelevance +
    breakdown.journalQuality * w.journalQuality +
    breakdown.publisherScore * w.publisherScore +
    breakdown.authorScore * w.authorScore +
    breakdown.citationCount * w.citationCount +
    breakdown.recency * w.recency;
  return Math.round(Math.min(100, Math.max(0, raw)));
}

export function verificationScoreFromChecks(checks: number[]): number {
  if (!checks.length) return 0;
  return Math.round(checks.reduce((a, b) => a + b, 0) / checks.length);
}

export function finalizeVerification(input: {
  breakdown: ScoreBreakdown;
  topic: string;
  domain: string;
  title: string;
  excerpt: string;
  retracted: boolean;
  blocked: boolean;
  partial: Omit<SourceVerificationV2, "status" | "sourceScore" | "verificationScore" | "scoreBreakdown">;
}): Pick<SourceVerificationV2, "status" | "sourceScore" | "verificationScore" | "scoreBreakdown" | "warnings"> {
  const sourceScore = compositeSourceScore(input.breakdown);
  const relevanceRaw = topicRelevanceScore(input.topic, input.domain, input.title, input.excerpt);
  const warnings: string[] = [...input.partial.warnings];

  if (input.retracted) warnings.push("Источник отозван (retracted)");
  if (input.blocked) warnings.push("URL в blocklist");
  if (sourceScore < MIN_SOURCE_SCORE) warnings.push(`sourceScore ${sourceScore} < ${MIN_SOURCE_SCORE}`);
  if (relevanceRaw < MIN_TOPIC_RELEVANCE) warnings.push(`relevance ${relevanceRaw} < ${MIN_TOPIC_RELEVANCE}`);

  const checkScores = [
    input.partial.doiConfidence * 100,
    input.breakdown.excerptQuality,
    input.breakdown.publisherScore,
    input.breakdown.journalScore,
    input.breakdown.authorScore,
  ];
  const verificationScore = verificationScoreFromChecks(checkScores);

  let status: SourceVerificationV2["status"] = "verified";
  if (input.retracted || input.blocked || sourceScore < MIN_SOURCE_SCORE || relevanceRaw < MIN_TOPIC_RELEVANCE) {
    status = "rejected";
  }

  return { status, sourceScore, verificationScore, scoreBreakdown: input.breakdown, warnings };
}
