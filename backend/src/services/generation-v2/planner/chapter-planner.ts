// @ts-nocheck
import type { ChapterPlanV2, PlanningContext, VkrOutlineV2 } from "../shared/types/planning.types";
import type { EvidencePackV2 } from "../shared/types/evidence-pack.types";
import { CHAPTER_GOALS, CHAPTER_READINESS_MIN } from "./planning-constants";
import { buildSectionPlan } from "./section-planner";
import { scoreChapterPlanReadiness } from "./chapter-readiness";

function findChapterPack(ctx: PlanningContext, chapterNum: number): EvidencePackV2 | null {
  return (
    ctx.evidencePacks.find((p) => p.packType === "chapter" && p.metadata.chapterNum === chapterNum) ??
    ctx.evidencePacks.find((p) => p.packType === "chapter" && p.packKey === `chapter-${chapterNum}`) ??
    null
  );
}

export function buildChapterPlan(
  chapter: VkrOutlineV2["chapters"][number],
  ctx: PlanningContext
): ChapterPlanV2 {
  const pack = findChapterPack(ctx, chapter.number);
  const sections = chapter.sections.map((sec) => buildSectionPlan(sec, chapter.number, ctx, pack));

  const expectedClaims = pack?.claims.map((c) => c.text).slice(0, 8) ?? sections.flatMap((s) => s.expectedClaims).slice(0, 8);
  const expectedEvidence = pack?.evidence.map((e) => e.excerpt.slice(0, 120)).slice(0, 6) ?? [];
  const sourceIds = [...new Set(pack?.evidence.map((e) => e.sourceId) ?? pack?.citations.map((c) => c.sourceId) ?? [])].slice(0, 10);

  const readiness = scoreChapterPlanReadiness(chapter.number, sections, pack, ctx);

  const expectedTables = sections.flatMap((s) => s.expectedTables);
  const expectedFigures = sections.flatMap((s) => s.expectedFigures);

  return {
    chapterNum: chapter.number,
    title: chapter.title,
    goal: CHAPTER_GOALS[chapter.number] ?? ctx.card.goal,
    expectedOutcome: (Array.isArray(ctx.card.expectedResults) ? ctx.card.expectedResults[chapter.number - 1] : undefined) ?? `Результаты главы ${chapter.number}`,
    sections,
    expectedClaims,
    expectedEvidence,
    expectedSources: sourceIds,
    expectedTables,
    expectedFigures,
    expectedTerminology: (Array.isArray(ctx.card.keyConcepts) ? ctx.card.keyConcepts : []).slice(0, 6),
    expectedResults: (Array.isArray(ctx.card.expectedResults) ? ctx.card.expectedResults : []).slice(0, 3),
    experimentSection: ctx.card.experimentType !== "none" && chapter.number === 2,
    constraints: (Array.isArray(ctx.card.limitations) ? ctx.card.limitations : []).slice(0, 4),
    targetWords: sections.reduce((s, sec) => s + sec.targetWords, 0) + 650,
    status: readiness.ready ? "approved" : "draft",
    readinessScore: readiness.score,
    evidencePackKey: pack?.packKey ?? null,
    evidencePackId: pack?.id ?? null,
  };
}

export function buildChapterPlans(outline: VkrOutlineV2, ctx: PlanningContext): ChapterPlanV2[] {
  return outline.chapters.map((ch) => buildChapterPlan(ch, ctx));
}

export function avgChapterReadiness(plans: ChapterPlanV2[]): number {
  if (!plans.length) return 0;
  return Math.round(plans.reduce((s, p) => s + p.readinessScore, 0) / plans.length);
}

export function allChaptersReady(plans: ChapterPlanV2[]): boolean {
  return plans.length === 3 && plans.every((p) => p.readinessScore >= CHAPTER_READINESS_MIN);
}
