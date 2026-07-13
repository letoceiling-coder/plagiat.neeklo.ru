// @ts-nocheck
import type { ChapterReadiness } from "../../shared/types/research-readiness.types";
import type { EvidencePackV2 } from "../../shared/types/evidence-pack.types";
import { DEFAULT_READINESS_THRESHOLDS } from "./readiness-constants";

export function computeChapterReadiness(
  chapterPacks: EvidencePackV2[],
  chapterMin = DEFAULT_READINESS_THRESHOLDS.chapterMin
): ChapterReadiness[] {
  return chapterPacks.map((pack) => {
    const chapterNum = pack.metadata.chapterNum ?? 0;
    const claimScore = Math.min(1, pack.claims.length / 3);
    const evidenceScore = Math.min(1, pack.evidence.length / 3);
    const citationScore = Math.min(1, pack.citations.length / 2);
    const score = Math.round(
      (pack.coverage * 0.4 + pack.confidence * 0.3 + ((claimScore + evidenceScore + citationScore) / 3) * 0.3) * 100
    );

    return {
      chapterNum,
      packKey: pack.packKey,
      title: pack.topic || pack.packKey,
      score,
      coverage: pack.coverage,
      confidence: pack.confidence,
      claimCount: pack.claims.length,
      evidenceCount: pack.evidence.length,
      citationCount: pack.citations.length,
      ready: score >= chapterMin,
    };
  });
}
