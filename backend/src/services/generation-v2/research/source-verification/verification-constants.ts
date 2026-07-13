// @ts-nocheck
import type { JournalQuality } from "../../shared/types/verification.types";

/** Architecture Freeze composite weights (PIPELINE_V2 §5). */
export const SOURCE_SCORE_WEIGHTS = {
  doiConfidence: 0.15,
  excerptQuality: 0.15,
  topicRelevance: 0.2,
  journalQuality: 0.15,
  publisherScore: 0.1,
  authorScore: 0.1,
  citationCount: 0.1,
  recency: 0.05,
} as const;

export const MIN_SOURCE_SCORE = 40;
export const MIN_TOPIC_RELEVANCE = 4;
export const MIN_EXCERPT_LEN = 120;
export const VERIFY_BATCH_SIZE = 5;

export const KNOWN_PUBLISHERS: Record<string, number> = {
  springer: 85,
  elsevier: 85,
  wiley: 82,
  ieee: 80,
  mdpi: 55,
  "издательство урал": 70,
  "издательство юрайт": 68,
  "издательство лань": 65,
  cyberleninka: 60,
  elibrary: 58,
};

export const JOURNAL_TIER_PATTERNS: Array<{ pattern: RegExp; tier: JournalQuality["tier"]; score: number }> = [
  { pattern: /scopus|elsevier|springer|wiley|nature|science/i, tier: "scopus", score: 85 },
  { pattern: /web of science|wos|clarivate/i, tier: "wos", score: 90 },
  { pattern: /вак|vak|rsci|ринц/i, tier: "vak", score: 75 },
  { pattern: /predatory|beall|questionable/i, tier: "predatory", score: 15 },
];

export const PREDATORY_PUBLISHERS = [/mdpi.*special issue/i, /omics/i, /scirp/i];
