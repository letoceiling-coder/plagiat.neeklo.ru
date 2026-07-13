// @ts-nocheck
import prisma from "../../../lib/prisma";
import type { KnowledgeMetricsResponse, NormalizationMetrics } from "../shared/types/knowledge.types";

export async function computeKnowledgeMetrics(projectId: string): Promise<KnowledgeMetricsResponse> {
  const [objects, claims, entities, concepts, relations, evidence, graphRow] = await Promise.all([
    prisma.generationV2KnowledgeObject.count({ where: { projectId } }),
    prisma.generationV2Claim.count({ where: { projectId, origin: "source", status: "active" } }),
    prisma.generationV2Entity.count({ where: { projectId, status: "active" } }),
    prisma.generationV2Concept.count({ where: { projectId } }),
    prisma.generationV2Relation.count({ where: { projectId } }),
    prisma.generationV2Evidence.count({ where: { source: { projectId } } }),
    prisma.generationV2KnowledgeGraph.findUnique({ where: { projectId } }),
  ]);

  const rc = await prisma.generationV2ResearchCard.findUnique({ where: { projectId } });
  const memory = rc?.researchMemoryJson as { knowledgeIngestStats?: { durationMs?: number } } | null;
  const ingestDurationMs = memory?.knowledgeIngestStats?.durationMs ?? null;
  const norm = (graphRow?.metricsJson ?? null) as NormalizationMetrics | null;

  return {
    knowledgeObjects: objects,
    claims,
    entities,
    relations,
    concepts,
    evidence,
    avgClaimsPerSource: objects ? Math.round((claims / objects) * 10) / 10 : 0,
    avgEntitiesPerSource: objects ? Math.round((entities / objects) * 10) / 10 : 0,
    avgRelationsPerSource: objects ? Math.round((relations / objects) * 10) / 10 : 0,
    ingestDurationMs,
    canonicalEntities: norm?.canonicalEntities,
    aliases: norm?.aliases,
    mergedClaims: norm?.mergedClaims,
    contradictions: norm?.contradictions,
    duplicateKnowledge: norm?.duplicateKnowledge,
    graphNodes: norm?.graphNodes,
    graphEdges: norm?.graphEdges,
  };
}
