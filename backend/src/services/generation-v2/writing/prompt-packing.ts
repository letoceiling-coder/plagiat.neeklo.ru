// @ts-nocheck
import type { CardBrief, PromptPack, SectionPlan } from "../shared/types/writing.types";
import type { ChapterPlanV2 } from "../shared/types/planning.types";
import { buildCitationGuide } from "./citation-resolver";
import type { ResolvedCitation } from "../shared/types/writing.types";

export function packPrompt(input: {
  cardBrief: CardBrief;
  chapterPlan: ChapterPlanV2 | null;
  sectionPlan: SectionPlan | null;
  evidenceExcerpts: string[];
  citations: ResolvedCitation[];
  constraints: string[];
}): PromptPack {
  const sectionDirectives: string[] = [];
  if (input.sectionPlan) {
    sectionDirectives.push(`Goal: ${input.sectionPlan.goal}`);
    sectionDirectives.push(`Scope: ${input.sectionPlan.scope}`);
    sectionDirectives.push(`Expected conclusion: ${input.sectionPlan.expectedConclusion}`);
    if (input.sectionPlan.expectedTables.length) {
      sectionDirectives.push(`Tables: ${input.sectionPlan.expectedTables.map((t) => t.caption).join("; ")}`);
    }
    if (input.sectionPlan.expectedFigures.length) {
      sectionDirectives.push(`Figures: ${input.sectionPlan.expectedFigures.map((f) => f.caption).join("; ")}`);
    }
  }
  if (input.chapterPlan) {
    sectionDirectives.push(`Chapter goal: ${input.chapterPlan.goal}`);
  }

  return {
    systemRules: [
      "Academic VKR section — no LLM call in Phase 2B",
      "Use only provided claims and evidence",
      "Maintain citation labels from CitationGuide",
      "Respect GOST-style structure",
    ],
    cardBrief: input.cardBrief,
    sectionDirectives,
    evidenceExcerpts: input.evidenceExcerpts,
    citationGuide: buildCitationGuide(input.citations),
    constraints: input.constraints,
  };
}
