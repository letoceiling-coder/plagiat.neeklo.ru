// @ts-nocheck
import type { ChapterPlanV2, VkrOutlineV2 } from "../shared/types/planning.types";
import type { WritingLoadContext, WritingReadinessReport } from "../shared/types/writing.types";
import { WRITING_READINESS_THRESHOLD } from "./writing-constants";

export function assessWritingReadiness(ctx: WritingLoadContext): WritingReadinessReport {
  const mem = ctx.projectMemoryJson;
  const outline = ctx.outline;
  const planningReady = Boolean(outline && ctx.chapterPlans.length === 3);
  const outlineApproved = Boolean(outline?.approvedAt);
  const evidencePacksReady = ctx.evidencePacks.filter((p) => p.packType === "chapter").length >= 3;
  const chapterPlansReady = ctx.chapterPlans.every((p) => p.sections.length === 3);

  let score = 0;
  if (planningReady) score += 25;
  if (outlineApproved) score += 15;
  if (evidencePacksReady) score += 20;
  if (chapterPlansReady) score += 20;
  if (ctx.graph) score += 10;
  if (ctx.researchMemory.researchReadinessMetrics?.passed) score += 10;

  const sectionsTotal = ctx.sections.filter((s) => s.kind === "section").length;
  const chaptersReady = ctx.chapterPlans.filter((p) => p.readinessScore >= 40).length;

  return {
    score: Math.min(100, score),
    threshold: WRITING_READINESS_THRESHOLD,
    passed: score >= WRITING_READINESS_THRESHOLD,
    planningReady,
    outlineApproved,
    evidencePacksReady,
    chapterPlansReady,
    sectionReadinessAvg: 0,
    sectionsReady: 0,
    sectionsTotal,
    chaptersReady,
    checkedAt: new Date().toISOString(),
  };
}

export function finalizeReadiness(
  base: WritingReadinessReport,
  sectionScores: number[]
): WritingReadinessReport {
  const avg = sectionScores.length
    ? Math.round(sectionScores.reduce((a, b) => a + b, 0) / sectionScores.length)
    : 0;
  const sectionsReady = sectionScores.filter((s) => s >= 50).length;
  const score = Math.min(100, Math.round(base.score * 0.7 + avg * 0.3));
  return {
    ...base,
    score,
    passed: score >= base.threshold,
    sectionReadinessAvg: avg,
    sectionsReady,
  };
}
