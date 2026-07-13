// @ts-nocheck
import type { CriticIssue, CriticReport, PlanningContext, VkrOutlineV2 } from "../shared/types/planning.types";

function topicInText(text: string, topic: string): boolean {
  const words = topic.toLowerCase().split(/\s+/).filter((w) => w.length > 4);
  const lower = text.toLowerCase();
  return words.length === 0 || words.filter((w) => lower.includes(w)).length >= Math.ceil(words.length * 0.3);
}

export function critiqueOutline(outline: VkrOutlineV2, ctx: PlanningContext, iteration = 0): CriticReport {
  const issues: CriticIssue[] = [];

  if (outline.chapters.length !== 3) {
    issues.push({
      code: "struct.outline.chapters.count",
      message: "Outline must have exactly 3 chapters",
      severity: "error",
      location: "chapters",
    });
  }

  for (const ch of outline.chapters) {
    if (ch.sections.length !== 3) {
      issues.push({
        code: "struct.outline.sections.per_chapter",
        message: `Chapter ${ch.number} must have 3 sections`,
        severity: "error",
        location: `chapter.${ch.number}`,
      });
    }
    if (ch.number >= 2 && ctx.card.object && !ch.title.includes("«") && !topicInText(ch.title, ctx.card.object)) {
      issues.push({
        code: "research.object.in_chapter_title",
        message: `Chapter ${ch.number} should reference research object`,
        severity: "warning",
        location: `chapter.${ch.number}.title`,
      });
    }
  }

  if (ctx.card.goal && !topicInText(outline.chapters.map((c) => c.title).join(" "), ctx.card.goal)) {
    issues.push({
      code: "research.goal.alignment",
      message: "Chapter titles should align with research goal themes",
      severity: "info",
      location: "chapters",
    });
  }

  if (ctx.readinessScore < 55) {
    issues.push({
      code: "readiness.below_threshold",
      message: `Research readiness ${ctx.readinessScore} below 55 — planning may be incomplete`,
      severity: "warning",
    });
  }

  const errors = issues.filter((i) => i.severity === "error");
  const severity: CriticReport["severity"] = errors.length ? "high" : issues.length > 2 ? "medium" : "low";

  return {
    ok: errors.length === 0,
    issues,
    severity,
    iteration,
  };
}
