// @ts-nocheck
import type { ResearchMemory, ResearchCard } from "../shared/types/research.types";

export function buildResearchMemory(input: Omit<ResearchMemory, "frozenAt" | "searchPassStats" | "sourceDiscoverySummary" | "knowledgeIngestStats">): ResearchMemory {
  return {
    ...input,
    searchPassStats: [],
    sourceDiscoverySummary: null,
    knowledgeIngestStats: null,
    frozenAt: null,
  };
}

export function freezeResearchMemory(memory: ResearchMemory): ResearchMemory {
  return { ...memory, frozenAt: new Date().toISOString() };
}

export function mergeResearchCardEdits(card: ResearchCard, patch: Partial<ResearchCard>): ResearchCard {
  return {
    ...card,
    ...patch,
    version: (card.version ?? 1) + 1,
    tasks: patch.tasks ?? card.tasks,
    methods: patch.methods ?? card.methods,
    researchQuestions: patch.researchQuestions ?? card.researchQuestions,
    limitations: patch.limitations ?? card.limitations,
    expectedResults: patch.expectedResults ?? card.expectedResults,
    keyConcepts: patch.keyConcepts ?? card.keyConcepts,
    keywords: patch.keywords ?? card.keywords,
    technologies: patch.technologies ?? card.technologies,
    requiredStandards: patch.requiredStandards ?? card.requiredStandards,
    requiredLaws: patch.requiredLaws ?? card.requiredLaws,
    legalBase: patch.legalBase ?? card.legalBase,
  };
}
