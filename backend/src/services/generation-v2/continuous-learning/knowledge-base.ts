// @ts-nocheck
import type { KnowledgeBaseEntry } from "../shared/types/continuous-learning.types";
import { KNOWLEDGE_BASE_MIN_SCORE, KNOWLEDGE_BASE_TOP_N } from "./continuous-learning.constants";
import { listLearningRecords } from "./learning-store";

let cached: KnowledgeBaseEntry[] = [];

export function refreshKnowledgeBase(): KnowledgeBaseEntry[] {
  cached = listLearningRecords(1000)
    .filter((r) => r.compositeScore >= KNOWLEDGE_BASE_MIN_SCORE)
    .sort((a, b) => b.compositeScore - a.compositeScore)
    .slice(0, KNOWLEDGE_BASE_TOP_N)
    .map((record, i) => ({ rank: i + 1, record: { ...record, inKnowledgeBase: true } }));
  return cached;
}

export function getKnowledgeBase(): KnowledgeBaseEntry[] {
  if (!cached.length) return refreshKnowledgeBase();
  return cached;
}
