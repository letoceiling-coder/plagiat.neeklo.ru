// @ts-nocheck
import type {
  ChapterWritingPackage,
  WritingMetrics,
  WritingReadinessReport,
  WritingValidationReport,
} from "../shared/types/writing.types";
import { WRITER_INPUT_TOKEN_BUDGET } from "./writing-constants";

export function buildWritingMetrics(
  chapterPackages: ChapterWritingPackage[],
  readiness: WritingReadinessReport,
  validation: WritingValidationReport,
  durationMs: number
): WritingMetrics {
  const allSections = chapterPackages.flatMap((c) => c.sections);
  const sizes = allSections.map((s) => s.sizeBytes);
  const tokensUsed = allSections.map((s) => s.tokenBudget.used);

  return {
    writingReadinessScore: readiness.score,
    chapterPackages: chapterPackages.length,
    sectionPackages: allSections.length,
    avgPackageSizeBytes: sizes.length ? Math.round(sizes.reduce((a, b) => a + b, 0) / sizes.length) : 0,
    totalTokenBudget: allSections.length * WRITER_INPUT_TOKEN_BUDGET,
    avgTokenUsed: tokensUsed.length ? Math.round(tokensUsed.reduce((a, b) => a + b, 0) / tokensUsed.length) : 0,
    avgTokenRemaining: tokensUsed.length
      ? Math.round(
          allSections.reduce((s, p) => s + p.tokenBudget.remaining, 0) / allSections.length
        )
      : WRITER_INPUT_TOKEN_BUDGET,
    validationOk: validation.ok,
    durationMs,
    phase: "2B",
  };
}
