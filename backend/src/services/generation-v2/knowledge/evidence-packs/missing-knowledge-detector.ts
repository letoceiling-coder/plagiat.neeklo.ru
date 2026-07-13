// @ts-nocheck
import { jaccardSimilarity } from "../normalization/normalize-utils";
import type { CoverageAnalysis, MissingKnowledgeItem, PackBuildContext } from "../../shared/types/evidence-pack.types";

export function detectMissingKnowledge(
  ctx: PackBuildContext,
  coverage: CoverageAnalysis,
  claims: Array<{ text: string }>,
  entityLabels: string[]
): MissingKnowledgeItem[] {
  const missing: MissingKnowledgeItem[] = [];

  for (const c of coverage.missingConcepts) {
    missing.push({ kind: "concept", label: c, reason: "keyConcept not covered by claims/concepts" });
  }

  for (const task of ctx.tasks) {
    const supported = claims.some((cl) => jaccardSimilarity(cl.text, task) >= 0.25);
    if (!supported) {
      missing.push({ kind: "task", label: task.slice(0, 120), reason: "research task without supporting claim" });
    }
  }

  if (ctx.object && !entityLabels.some((e) => e.toLowerCase().includes(ctx.object!.toLowerCase().slice(0, 20)))) {
    missing.push({ kind: "entity", label: ctx.object, reason: "research object not found in entities" });
  }

  return missing;
}
