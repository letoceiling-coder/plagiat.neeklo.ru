// @ts-nocheck
import { randomUUID } from "crypto";
import prisma from "../../../../lib/prisma";
import { logger } from "../../../../lib/logger";
import { generationV2EventRepo } from "../../shared/repositories/prisma.repositories";
import type {
  KnowledgeGraphResponse,
  KnowledgeNormalizationResponse,
  NormalizationMetrics,
} from "../../shared/types/knowledge.types";
import type { ResearchMemory } from "../../shared/types/research.types";
import { runNormalizationPipeline } from "./normalization-pipeline";
import { normalizeText } from "./normalize-utils";
import type { ClaimRecord } from "./claim-merger";
import type { ConceptRecord } from "./concept-normalizer";
import type { EntityRecord } from "./canonical-entity-engine";
import type { EvidenceRecord } from "./evidence-merger";
import type { RelationRecord } from "./relation-normalizer";

async function loadProjectKnowledge(projectId: string) {
  const [entities, concepts, claims, relations, evidence, objects, sources] = await Promise.all([
    prisma.generationV2Entity.findMany({ where: { projectId, status: "active" } }),
    prisma.generationV2Concept.findMany({ where: { projectId } }),
    prisma.generationV2Claim.findMany({ where: { projectId, origin: "source" } }),
    prisma.generationV2Relation.findMany({ where: { projectId } }),
    prisma.generationV2Evidence.findMany({ where: { source: { projectId } } }),
    prisma.generationV2KnowledgeObject.findMany({
      where: { projectId },
      include: { source: { select: { title: true, scoresJson: true } } },
    }),
    prisma.generationV2Source.findMany({
      where: { projectId, verification: "verified" },
      select: { id: true, title: true, scoresJson: true },
    }),
  ]);

  return { entities, concepts, claims, relations, evidence, objects, sources };
}

async function persistNormalization(projectId: string, result: ReturnType<typeof runNormalizationPipeline> extends infer R ? R : never) {
  const canonicalEntityIds = new Set(result.entities.map((e) => e.id));
  const canonicalConceptIds = new Set(result.concepts.map((c) => c.id));
  const canonicalClaimIds = new Set(result.claims.map((c) => c.id));

  await prisma.$transaction(async (tx) => {
    for (const [oldId, newId] of result.entityIdMap) {
      if (oldId === newId) continue;
      await tx.generationV2Entity.updateMany({
        where: { id: oldId, projectId },
        data: { status: "merged", canonicalId: newId },
      });
    }

    for (const e of result.entities) {
      await tx.generationV2Entity.update({
        where: { id: e.id },
        data: { label: e.label, aliases: e.aliases, canonicalId: e.id, status: "active" },
      });
    }

    for (const [oldId, newId] of result.conceptIdMap) {
      if (oldId === newId) continue;
      await tx.generationV2Concept.deleteMany({ where: { id: oldId, projectId } }).catch(() => undefined);
    }

    for (const c of result.concepts) {
      await tx.generationV2Concept.update({
        where: { id: c.id },
        data: { label: c.label, normalizedLabel: normalizeText(c.label), canonicalId: c.id },
      });
    }

    for (const [oldId, newId] of result.claimIdMap) {
      if (oldId === newId) continue;
      await tx.generationV2Evidence.updateMany({ where: { claimId: oldId }, data: { claimId: newId } });
      await tx.generationV2Claim.updateMany({
        where: { id: oldId, projectId },
        data: { status: "merged", canonicalId: newId },
      });
    }

    for (const c of result.claims) {
      await tx.generationV2Claim.update({
        where: { id: c.id },
        data: { text: c.text, confidence: c.confidence, canonicalId: c.id, status: "active" },
      });
    }

    const relationIds = new Set(result.relations.map((r) => r.id));
    const existingRelations = await tx.generationV2Relation.findMany({ where: { projectId }, select: { id: true } });
    const toDelete = existingRelations.filter((r) => !relationIds.has(r.id)).map((r) => r.id);
    if (toDelete.length) await tx.generationV2Relation.deleteMany({ where: { id: { in: toDelete } } });

    for (const r of result.relations) {
      await tx.generationV2Relation.upsert({
        where: { id: r.id },
        create: {
          id: r.id,
          projectId,
          fromKind: r.fromKind,
          fromId: r.fromId,
          toKind: r.toKind,
          toId: r.toId,
          relType: r.relType,
          weight: r.weight,
        },
        update: {
          fromId: r.fromId,
          toId: r.toId,
          weight: r.weight,
        },
      });
    }

    const evidenceIds = new Set(result.evidence.map((e) => e.id));
    const existingEvidence = await tx.generationV2Evidence.findMany({
      where: { source: { projectId } },
      select: { id: true },
    });
    const evDelete = existingEvidence.filter((e) => !evidenceIds.has(e.id)).map((e) => e.id);
    if (evDelete.length) await tx.generationV2Evidence.deleteMany({ where: { id: { in: evDelete } } });

    for (const ev of result.evidence) {
      await tx.generationV2Evidence.upsert({
        where: { id: ev.id },
        create: {
          id: ev.id,
          claimId: ev.claimId,
          sourceId: ev.sourceId,
          excerpt: ev.excerpt,
          matchScore: ev.matchScore,
          matchMethod: ev.matchMethod,
        },
        update: {
          claimId: ev.claimId,
          excerpt: ev.excerpt,
          matchScore: ev.matchScore,
        },
      });
    }

    await tx.generationV2KnowledgeGraph.upsert({
      where: { projectId },
      create: {
        id: randomUUID(),
        projectId,
        graphJson: result.graph as object,
        metricsJson: result.metrics as object,
        validationJson: result.validation as object,
      },
      update: {
        graphJson: result.graph as object,
        metricsJson: result.metrics as object,
        validationJson: result.validation as object,
        normalizedAt: new Date(),
      },
    });

    void canonicalEntityIds;
    void canonicalConceptIds;
    void canonicalClaimIds;
  });
}

export async function runKnowledgeNormalizationPhase1C2(projectId: string): Promise<NormalizationMetrics> {
  await generationV2EventRepo.append(projectId, "KnowledgeNormalizationStarted", {});

  const data = await loadProjectKnowledge(projectId);
  if (!data.objects.length) {
    throw new Error("No knowledge objects to normalize — run extraction first");
  }

  const pipelineInput = {
    projectId,
    sources: data.sources.map((s) => {
      const scores = (s.scoresJson ?? {}) as Record<string, number>;
      return { id: s.id, title: s.title, sourceScore: scores.sourceScore ?? scores.finalSourceScore ?? 0 };
    }),
    entities: data.entities.map(
      (e): EntityRecord => ({
        id: e.id,
        label: e.label,
        entityType: e.entityType,
        aliases: e.aliases,
      })
    ),
    concepts: data.concepts.map(
      (c): ConceptRecord => ({
        id: c.id,
        label: c.label,
        domain: c.domain,
        fromOntology: c.fromOntology,
        depth: c.depth,
      })
    ),
    claims: data.claims
      .filter((c) => c.status !== "merged")
      .map(
        (c): ClaimRecord => ({
          id: c.id,
          text: c.text,
          type: c.type,
          polarity: c.polarity,
          confidence: c.confidence,
          sourceId: c.sourceId,
        })
      ),
    relations: data.relations.map(
      (r): RelationRecord => ({
        id: r.id,
        fromKind: r.fromKind,
        fromId: r.fromId,
        toKind: r.toKind,
        toId: r.toId,
        relType: r.relType,
        weight: r.weight,
      })
    ),
    evidence: data.evidence.map(
      (e): EvidenceRecord => ({
        id: e.id,
        claimId: e.claimId,
        sourceId: e.sourceId,
        excerpt: e.excerpt,
        matchScore: e.matchScore,
        matchMethod: e.matchMethod,
      })
    ),
    knowledgeObjects: data.objects.map((o) => ({
      id: o.id,
      sourceId: o.sourceId,
      title: o.source.title,
      summary: o.summary,
    })),
  };

  const result = runNormalizationPipeline(pipelineInput);
  await persistNormalization(projectId, result);

  const rc = await prisma.generationV2ResearchCard.findUnique({ where: { projectId } });
  const memory = (rc?.researchMemoryJson ?? {}) as ResearchMemory;
  await prisma.generationV2ResearchCard.update({
    where: { projectId },
    data: {
      researchMemoryJson: {
        ...memory,
        knowledgeNormalizationStats: result.metrics,
      } as object,
    },
  });

  await generationV2EventRepo.append(projectId, "KnowledgeNormalized", result.metrics);
  logger.info(
    `[gen-v2] knowledge normalize 1C.2 project=${projectId} mergedClaims=${result.metrics.mergedClaims} canonicalEntities=${result.metrics.canonicalEntities} contradictions=${result.metrics.contradictions}`
  );

  return result.metrics;
}

export async function getKnowledgeGraphResponse(projectId: string): Promise<KnowledgeGraphResponse | null> {
  const row = await prisma.generationV2KnowledgeGraph.findUnique({ where: { projectId } });
  if (!row) return null;
  return {
    graph: row.graphJson as KnowledgeGraphResponse["graph"],
    metrics: (row.metricsJson as NormalizationMetrics) ?? null,
    validation: (row.validationJson as KnowledgeGraphResponse["validation"]) ?? null,
  };
}

export async function getKnowledgeNormalizationResponse(projectId: string): Promise<KnowledgeNormalizationResponse> {
  const graph = await getKnowledgeGraphResponse(projectId);
  if (!graph) {
    return { status: "pending", metrics: null, validation: null };
  }
  return { status: "ready", metrics: graph.metrics, validation: graph.validation };
}

export async function getKnowledgeValidationResponse(projectId: string) {
  const graph = await getKnowledgeGraphResponse(projectId);
  if (!graph?.validation) throw new Error("Knowledge validation not available — run normalization");
  return graph.validation;
}
