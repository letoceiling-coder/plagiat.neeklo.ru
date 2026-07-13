// @ts-nocheck
import type { ResearchCard } from "../shared/types/research.types";
import type { CardBrief } from "../shared/types/writing.types";
import { truncateToTokens } from "./context-compression";

export function buildCardBrief(card: ResearchCard): CardBrief {
  return {
    goal: truncateToTokens(card.goal, 120),
    object: card.object ? truncateToTokens(card.object, 60) : null,
    subject: truncateToTokens(card.subject, 80),
    researchType: card.researchType,
    keyConcepts: (Array.isArray(card.keyConcepts) ? card.keyConcepts : []).slice(0, 5),
    tasks: (Array.isArray(card.tasks) ? card.tasks : []).slice(0, 5).map((t) => truncateToTokens(t, 40)),
    researchQuestions: (Array.isArray(card.researchQuestions) ? card.researchQuestions : []).slice(0, 3).map((q) => truncateToTokens(q, 50)),
  };
}
