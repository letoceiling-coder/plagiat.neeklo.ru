// @ts-nocheck
import type { ChapterPlanV2, CriticIssue, PlanningValidationReport, SectionPlan } from "../shared/types/planning.types";

function sectionComplete(s: SectionPlan): boolean {
  return Boolean(
    s.goal &&
      s.scope &&
      s.expectedClaims.length > 0 &&
      s.expectedEvidencePacks.length > 0 &&
      s.expectedConcepts.length >= 0 &&
      s.expectedEntities.length >= 0 &&
      s.expectedConclusion
  );
}

export function validatePlanning(chapterPlans: ChapterPlanV2[]): PlanningValidationReport {
  const errors: CriticIssue[] = [];
  const warnings: CriticIssue[] = [];

  if (chapterPlans.length !== 3) {
    errors.push({ code: "plan.chapters.count", message: "Expected 3 chapter plans", severity: "error" });
  }

  let totalSections = 0;
  let completeSections = 0;

  for (const plan of chapterPlans) {
    if (plan.sections.length !== 3) {
      errors.push({
        code: "plan.sections.count",
        message: `Chapter ${plan.chapterNum}: expected 3 section plans`,
        severity: "error",
        location: `chapter.${plan.chapterNum}`,
      });
    }
    for (const sec of plan.sections) {
      totalSections += 1;
      if (sectionComplete(sec)) completeSections += 1;
      else {
        warnings.push({
          code: "plan.section.incomplete",
          message: `Section ${sec.sectionNum} missing required planning fields`,
          severity: "warning",
          location: `chapter.${plan.chapterNum}.${sec.sectionNum}`,
        });
      }
      if (!sec.expectedEvidencePacks.length) {
        errors.push({
          code: "plan.section.evidence_packs",
          message: `Section ${sec.sectionNum} has no expected evidence packs`,
          severity: "error",
        });
      }
    }
    if (!plan.expectedClaims.length) {
      warnings.push({
        code: "plan.chapter.claims",
        message: `Chapter ${plan.chapterNum} has no expected claims`,
        severity: "warning",
      });
    }
  }

  const sectionCoverage = totalSections ? completeSections / totalSections : 0;

  return {
    ok: errors.length === 0 && sectionCoverage >= 0.85,
    errors,
    warnings,
    sectionCoverage,
    checkedAt: new Date().toISOString(),
  };
}
