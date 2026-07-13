// @ts-nocheck
import type { NormalizationMetrics } from "../../shared/types/knowledge.types";
import type { KnowledgeGraphSnapshot } from "./knowledge-graph-builder";
import type { KnowledgeValidationReport } from "./knowledge-validator";

export function buildNormalizationMetrics(input: {
  graph: KnowledgeGraphSnapshot;
  validation: KnowledgeValidationReport;
  mergedClaims: number;
  mergedEvidence: number;
  canonicalEntities: number;
  aliasCount: number;
  durationMs: number;
}): NormalizationMetrics {
  return {
    mergedClaims: input.mergedClaims,
    mergedEvidence: input.mergedEvidence,
    canonicalEntities: input.canonicalEntities,
    aliases: input.aliasCount,
    contradictions: input.graph.contradictions.length,
    duplicateKnowledge: input.graph.duplicates.length,
    graphNodes: input.graph.nodes.length,
    graphEdges: input.graph.edges.length,
    conceptMerged: 0,
    relationsDeduped: 0,
    durationMs: input.durationMs,
    valid: input.validation.valid,
    phase: "1C.2",
  };
}
