// @ts-nocheck
import type { EvidencePackV2 } from "../shared/types/evidence-pack.types";
import type { PlanningChapterReadiness, PlanningContext, SectionPlan } from "../shared/types/planning.types";
import { CHAPTER_READINESS_MIN } from "./planning-constants";

export function scoreChapterPlanReadiness(
  chapterNum: number,
  sections: SectionPlan[],
  pack: EvidencePackV2 | null,
  ctx: PlanningContext
): PlanningChapterReadiness {
  const sectionsComplete = sections.filter(
    (s) =>
      s.goal &&
      s.scope &&
      s.expectedClaims.length > 0 &&
      s.expectedEvidencePacks.length > 0 &&
      s.expectedConclusion
  ).length;

  const sectionScore = sections.length ? (sectionsComplete / sections.length) * 40 : 0;
  const packCoverage = pack?.coverage ?? 0;
  const packScore = packCoverage * 30;
  const claimsMapped = pack?.claims.length ?? sections.flatMap((s) => s.expectedClaims).length;
  const claimScore = Math.min(20, claimsMapped * 3);

  const readinessRow = ctx.chapterReadiness.find((c) => c.chapterNum === chapterNum);
  const researchScore = readinessRow ? (readinessRow.score / 100) * 10 : 5;

  const score = Math.round(sectionScore + packScore + claimScore + researchScore);

  return {
    chapterNum,
    score,
    evidencePackCoverage: packCoverage,
    claimsMapped,
    sectionsComplete,
    ready: score >= CHAPTER_READINESS_MIN,
  };
}
