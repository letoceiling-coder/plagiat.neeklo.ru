// @ts-nocheck
import type { ChapterWritingPackage, WritingValidationIssue, WritingValidationReport } from "../shared/types/writing.types";

const REQUIRED_PACKAGE_KEYS: Array<keyof ChapterWritingPackage["sections"][number]> = [
  "researchCard",
  "evidencePacks",
  "chapterPlan",
  "sectionPlan",
  "claims",
  "evidence",
  "entities",
  "concepts",
  "citations",
  "projectMemory",
  "researchMemory",
  "sectionMemory",
  "contextSummary",
  "tokenBudget",
  "priority",
];

export function validateWritingPackages(chapterPackages: ChapterWritingPackage[]): WritingValidationReport {
  const errors: WritingValidationIssue[] = [];
  const warnings: WritingValidationIssue[] = [];
  let packagesValidated = 0;

  if (chapterPackages.length !== 3) {
    errors.push({ code: "writing.chapters.count", message: "Expected 3 chapter writing packages", severity: "error" });
  }

  for (const ch of chapterPackages) {
    if (ch.sections.length !== 3) {
      warnings.push({
        code: "writing.sections.count",
        message: `Chapter ${ch.chapterNum}: expected 3 section packages`,
        severity: "warning",
        location: `chapter.${ch.chapterNum}`,
      });
    }

    for (const pkg of ch.sections) {
      packagesValidated += 1;
      for (const key of REQUIRED_PACKAGE_KEYS) {
        const val = pkg[key];
        if (val == null || (Array.isArray(val) && val.length === 0 && key !== "entities")) {
          if (["claims", "evidence", "citations", "sectionPlan"].includes(key)) {
            warnings.push({
              code: "writing.package.field_empty",
              message: `Missing or empty ${key}`,
              severity: "warning",
              location: `${ch.chapterNum}.${pkg.sectionNum}`,
            });
          }
        }
      }
      if (!pkg.knowledgeGraph) {
        warnings.push({
          code: "writing.graph.missing",
          message: "Knowledge graph not attached",
          severity: "warning",
          location: `${ch.chapterNum}.${pkg.sectionNum}`,
        });
      }
      if (pkg.tokenBudget.used > pkg.tokenBudget.total) {
        errors.push({
          code: "writing.token.over_budget",
          message: `Token budget exceeded: ${pkg.tokenBudget.used}/${pkg.tokenBudget.total}`,
          severity: "error",
          location: `${ch.chapterNum}.${pkg.sectionNum}`,
        });
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    packagesValidated,
    checkedAt: new Date().toISOString(),
  };
}
