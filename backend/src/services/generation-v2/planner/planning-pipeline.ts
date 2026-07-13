// @ts-nocheck
import type { PlanningLoadResult, PlanningResult } from "../shared/types/planning.types";
import { buildPlanningContext } from "./research-planner";
import { generateOutline } from "./outline-generator";
import { critiqueOutline } from "./outline-critic";
import { reviseOutline } from "./outline-revision";
import { validateOutline } from "./outline-validator";
import { approveOutline } from "./outline-approval";
import { buildChapterPlans } from "./chapter-planner";
import { validatePlanning } from "./planning-validation";
import { buildPlanningMetrics } from "./planning-metrics";
import { MAX_OUTLINE_REVISIONS } from "./planning-constants";
import type { CriticReport } from "../shared/types/planning.types";

/** In-memory planning pipeline (no DB). */
export function runPlanningPipeline(load: PlanningLoadResult): PlanningResult {
  const started = Date.now();
  const ctx = buildPlanningContext(load);

  let outline = generateOutline(ctx);
  const criticHistory: CriticReport[] = [];
  let criticIssuesResolved = 0;

  for (let i = 0; i <= MAX_OUTLINE_REVISIONS; i++) {
    const report = critiqueOutline(outline, ctx, i);
    criticHistory.push(report);
    if (report.ok) break;
    const before = report.issues.length;
    outline = reviseOutline(outline, report, ctx);
    criticIssuesResolved += Math.max(0, before - critiqueOutline(outline, ctx, i).issues.length);
    if (i === MAX_OUTLINE_REVISIONS) break;
  }

  const outlineValidation = validateOutline(outline, ctx);
  const chapterPlans = buildChapterPlans(outline, ctx);
  const validation = validatePlanning(chapterPlans);

  const autoApprove = outlineValidation.ok && validation.ok;
  if (autoApprove) outline = approveOutline(outline);

  const metrics = buildPlanningMetrics({
    outline,
    chapterPlans,
    outlineValidation,
    planningValidation: validation,
    criticHistory,
    criticIssuesResolved,
    durationMs: Date.now() - started,
    approved: autoApprove,
  });

  return {
    outline,
    chapterPlans,
    metrics,
    validation,
    outlineValidation,
    criticHistory,
  };
}
