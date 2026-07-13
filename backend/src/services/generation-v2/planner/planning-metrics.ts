// @ts-nocheck
import type {
  ChapterPlanV2,
  CriticReport,
  OutlineValidationReport,
  PlanningMetrics,
  PlanningValidationReport,
  VkrOutlineV2,
} from "../shared/types/planning.types";
import { computeOutlineScore } from "./outline-validator";
import { avgChapterReadiness } from "./chapter-planner";

export function buildPlanningMetrics(input: {
  outline: VkrOutlineV2;
  chapterPlans: ChapterPlanV2[];
  outlineValidation: OutlineValidationReport;
  planningValidation: PlanningValidationReport;
  criticHistory: CriticReport[];
  criticIssuesResolved: number;
  durationMs: number;
  approved: boolean;
}): PlanningMetrics {
  const chapterReadinessAvg = avgChapterReadiness(input.chapterPlans);
  const outlineScore = computeOutlineScore(
    input.outlineValidation,
    input.criticIssuesResolved,
    chapterReadinessAvg
  );

  return {
    outlineScore,
    outlineVersion: input.outline.version ?? 1,
    chapterPlans: input.chapterPlans.length,
    sectionPlans: input.chapterPlans.reduce((s, p) => s + p.sections.length, 0),
    criticIterations: input.criticHistory.length,
    criticIssuesResolved: input.criticIssuesResolved,
    validationOk: input.planningValidation.ok,
    approvalStatus: input.approved ? "approved" : "draft",
    chapterReadinessAvg,
    durationMs: input.durationMs,
    phase: "2A",
  };
}
