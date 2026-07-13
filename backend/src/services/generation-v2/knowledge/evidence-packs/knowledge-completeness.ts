// @ts-nocheck
import type { EvidencePackStats, MissingKnowledgeItem } from "../../shared/types/evidence-pack.types";

export function computeKnowledgeCompleteness(input: {
  coverage: number;
  packCount: number;
  expectedPacks: number;
  avgConfidence: number;
  missingCount: number;
}): number {
  const packRatio = input.expectedPacks > 0 ? Math.min(1, input.packCount / input.expectedPacks) : 0;
  const missingPenalty = Math.min(0.25, input.missingCount * 0.03);
  const raw = input.coverage * 0.45 + packRatio * 0.25 + input.avgConfidence * 0.3 - missingPenalty;
  return Math.round(Math.min(1, Math.max(0, raw)) * 1000) / 1000;
}

export function buildEvidencePackStats(input: {
  packs: Array<{ packType: string; confidence: number; coverage: number }>;
  coverage: number;
  missingKnowledge: MissingKnowledgeItem[];
  durationMs: number;
  expectedPacks: number;
}): EvidencePackStats {
  const topicPacks = input.packs.filter((p) => p.packType === "topic").length;
  const chapterPacks = input.packs.filter((p) => p.packType === "chapter").length;
  const sourcePacks = input.packs.filter((p) => p.packType === "source").length;
  const avgConfidence = input.packs.length
    ? input.packs.reduce((s, p) => s + p.confidence, 0) / input.packs.length
    : 0;

  return {
    packCount: input.packs.length,
    topicPacks,
    chapterPacks,
    sourcePacks,
    coverage: Math.round(input.coverage * 1000) / 1000,
    avgConfidence: Math.round(avgConfidence * 1000) / 1000,
    knowledgeCompleteness: computeKnowledgeCompleteness({
      coverage: input.coverage,
      packCount: input.packs.length,
      expectedPacks: input.expectedPacks,
      avgConfidence,
      missingCount: input.missingKnowledge.length,
    }),
    missingKnowledge: input.missingKnowledge,
    durationMs: input.durationMs,
    phase: "1C.3",
  };
}
