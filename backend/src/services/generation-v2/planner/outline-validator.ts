// @ts-nocheck
import type { CriticIssue, OutlineValidationReport, PlanningContext, VkrOutlineV2 } from "../shared/types/planning.types";
import { OUTLINE_SCORE_MIN } from "./planning-constants";

export function validateOutline(outline: VkrOutlineV2, ctx: PlanningContext): OutlineValidationReport {
  const issues: CriticIssue[] = [];
  let score = 100;

  if (outline.chapters.length !== 3) {
    issues.push({ code: "struct.outline.chapters.count", message: "Need 3 chapters", severity: "error" });
    score -= 25;
  }

  for (const ch of outline.chapters) {
    if (ch.sections.length !== 3) {
      issues.push({
        code: "struct.outline.sections.per_chapter",
        message: `Chapter ${ch.number}: need 3 sections`,
        severity: "error",
        location: `chapter.${ch.number}`,
      });
      score -= 10;
    }
  }

  if (!outline.introduction?.title) {
    issues.push({ code: "struct.sections.required_kinds", message: "Missing introduction", severity: "error" });
    score -= 10;
  }
  if (!outline.conclusion?.title) {
    issues.push({ code: "struct.sections.required_kinds", message: "Missing conclusion", severity: "error" });
    score -= 10;
  }
  if (!outline.bibliography?.title) {
    issues.push({ code: "struct.sections.required_kinds", message: "Missing bibliography", severity: "error" });
    score -= 10;
  }

  if (ctx.readinessPassed) score += 5;
  else {
    issues.push({ code: "readiness.not_passed", message: "Research readiness not passed", severity: "warning" });
    score -= 5;
  }

  if (ctx.evidencePacks.filter((p) => p.packType === "chapter").length < 3) {
    issues.push({ code: "evidence.chapter_packs", message: "Fewer than 3 chapter evidence packs", severity: "warning" });
    score -= 8;
  }

  const outlineScore = Math.max(0, Math.min(100, score));
  const errors = issues.filter((i) => i.severity === "error");

  return {
    ok: errors.length === 0 && outlineScore >= OUTLINE_SCORE_MIN,
    outlineScore,
    issues,
    checkedAt: new Date().toISOString(),
  };
}

export function computeOutlineScore(
  validation: OutlineValidationReport,
  criticResolved: number,
  chapterReadinessAvg: number
): number {
  const base = validation.outlineScore;
  const bonus = Math.min(10, criticResolved * 2);
  const chapterPart = Math.round(chapterReadinessAvg * 0.15);
  return Math.min(100, Math.round(base * 0.75 + bonus + chapterPart));
}
