// @ts-nocheck
import { randomUUID } from "crypto";
import type { KnowledgeClaim } from "../../shared/types/knowledge.types";
import { MAX_CLAIMS_PER_SOURCE } from "../knowledge-constants";

function classifyClaim(s: string): KnowledgeClaim["type"] {
  if (/\d+[\d,.%]/.test(s)) return "numeric";
  if (/гост|фз|ст\.|закон|норматив/i.test(s)) return "legal";
  if (/метод|подход|модел|алгоритм/i.test(s)) return "methodological";
  if (/автор|исследован|показал|установил/i.test(s)) return "attribution";
  return "factual";
}

function claimConfidence(s: string): number {
  let c = 0.55;
  if (s.length > 80) c += 0.1;
  if (/\d/.test(s)) c += 0.08;
  if (/является|определяет|влияет|повышает|снижает/i.test(s)) c += 0.07;
  return Math.min(0.92, c);
}

export function extractClaims(excerpt: string, title: string): KnowledgeClaim[] {
  const base = excerpt || title;
  const sentences = base
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 35 && s.length <= 500);

  const titleClaim = title.length >= 20
    ? {
        id: randomUUID(),
        text: title,
        type: "factual" as const,
        polarity: "neutral" as const,
        confidence: 0.7,
        origin: "source" as const,
      }
    : null;

  const fromText = sentences.slice(0, MAX_CLAIMS_PER_SOURCE - (titleClaim ? 1 : 0)).map((text) => ({
    id: randomUUID(),
    text,
    type: classifyClaim(text),
    polarity: "supports" as const,
    confidence: claimConfidence(text),
    origin: "source" as const,
  }));

  return titleClaim ? [titleClaim, ...fromText] : fromText;
}
