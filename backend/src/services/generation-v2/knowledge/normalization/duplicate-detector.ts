// @ts-nocheck
import { jaccardSimilarity, normalizeText } from "./normalize-utils";

export interface KnowledgeObjectRef {
  id: string;
  sourceId: string;
  title: string;
  summary: string;
}

export interface DuplicateKnowledgePair {
  objectAId: string;
  objectBId: string;
  sourceAId: string;
  sourceBId: string;
  similarity: number;
  reason: string;
}

export function detectDuplicateKnowledge(objects: KnowledgeObjectRef[]): DuplicateKnowledgePair[] {
  const pairs: DuplicateKnowledgePair[] = [];

  for (let i = 0; i < objects.length; i++) {
    for (let j = i + 1; j < objects.length; j++) {
      const a = objects[i];
      const b = objects[j];
      const titleSim = jaccardSimilarity(a.title, b.title);
      const summarySim = jaccardSimilarity(a.summary, b.summary);
      const sim = Math.max(titleSim, summarySim);
      if (sim >= 0.75 || normalizeText(a.title) === normalizeText(b.title)) {
        pairs.push({
          objectAId: a.id,
          objectBId: b.id,
          sourceAId: a.sourceId,
          sourceBId: b.sourceId,
          similarity: Math.round(sim * 100) / 100,
          reason: titleSim >= summarySim ? "title_similarity" : "summary_similarity",
        });
      }
    }
  }

  return pairs;
}
