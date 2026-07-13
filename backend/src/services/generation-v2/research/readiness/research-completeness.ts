// @ts-nocheck
import type { EvidencePackStats } from "../../shared/types/evidence-pack.types";
import type { ResearchCompletenessReport } from "../../shared/types/research-readiness.types";
import type { KnowledgeValidationReport } from "../../knowledge/normalization/knowledge-validator";

export function computeResearchCompleteness(
  packStats: EvidencePackStats | null,
  validation: KnowledgeValidationReport | null,
  avgChapterScore: number
): ResearchCompletenessReport {
  const knowledgeCompleteness = packStats?.knowledgeCompleteness ?? 0;
  const packCoverage = packStats?.coverage ?? 0;
  const validationOk = validation?.valid ?? false;
  const gaps: string[] = [];

  if (knowledgeCompleteness < 0.5) gaps.push("Knowledge completeness below 50%");
  if (packCoverage < 0.5) gaps.push("Concept coverage below 50%");
  if (!validationOk) gaps.push("Knowledge graph validation failed");
  if ((packStats?.missingKnowledge.length ?? 0) > 0) {
    gaps.push(`${packStats!.missingKnowledge.length} missing knowledge items`);
  }

  const score = Math.round(
    (knowledgeCompleteness * 0.35 + packCoverage * 0.25 + (validationOk ? 0.2 : 0) + (avgChapterScore / 100) * 0.2) * 100
  );

  return {
    score,
    knowledgeCompleteness,
    packCoverage,
    validationOk,
    gaps,
  };
}
