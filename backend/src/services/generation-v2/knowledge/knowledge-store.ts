// @ts-nocheck
import prisma from "../../../lib/prisma";
import type { KnowledgeObject } from "../shared/types/knowledge.types";

/** Persist KnowledgeObject to relational tables — no chunks/embeddings in 1C.1. */
export async function persistKnowledgeObject(object: KnowledgeObject): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.generationV2KnowledgeObject.findUnique({ where: { sourceId: object.source.id } });

    if (existing) {
      const prev = existing.objectJson as KnowledgeObject;
      const claimIds = prev.claims.map((c) => c.id);
      if (claimIds.length) {
        await tx.generationV2Evidence.deleteMany({ where: { claimId: { in: claimIds } } });
        await tx.generationV2Claim.deleteMany({ where: { id: { in: claimIds } } });
      }
      if (prev.relations.length) {
        await tx.generationV2Relation.deleteMany({ where: { id: { in: prev.relations.map((r) => r.id) } } });
      }
      if (prev.entities.length) {
        await tx.generationV2Entity.deleteMany({ where: { id: { in: prev.entities.map((e) => e.id) } } });
      }
      if (prev.concepts.length) {
        await tx.generationV2Concept.deleteMany({ where: { id: { in: prev.concepts.map((c) => c.id) } } });
      }
      await tx.generationV2KnowledgeObject.delete({ where: { id: existing.id } });
    }

    await tx.generationV2KnowledgeObject.create({
      data: {
        id: object.id,
        projectId: object.projectId,
        sourceId: object.source.id,
        summary: object.summary,
        status: "ingested",
        objectJson: object as object,
        metadata: object.metadata as object,
      },
    });

    if (object.entities.length) {
      await tx.generationV2Entity.createMany({
        data: object.entities.map((e) => ({
          id: e.id,
          projectId: object.projectId,
          label: e.label,
          entityType: e.entityType,
          aliases: e.aliases,
        })),
      });
    }

    if (object.concepts.length) {
      await tx.generationV2Concept.createMany({
        data: object.concepts.map((c) => ({
          id: c.id,
          projectId: object.projectId,
          label: c.label,
          domain: c.domain,
          depth: c.depth,
          fromOntology: c.fromOntology,
        })),
      });
    }

    if (object.claims.length) {
      await tx.generationV2Claim.createMany({
        data: object.claims.map((c) => ({
          id: c.id,
          projectId: object.projectId,
          sourceId: object.source.id,
          text: c.text,
          type: c.type,
          origin: c.origin,
          polarity: c.polarity,
          confidence: c.confidence,
          status: "verified",
        })),
      });
    }

    if (object.evidence.length) {
      await tx.generationV2Evidence.createMany({
        data: object.evidence.map((ev) => ({
          id: ev.id,
          claimId: ev.claimId,
          sourceId: object.source.id,
          excerpt: ev.excerpt,
          matchScore: ev.matchScore,
          matchMethod: ev.matchMethod,
        })),
      });
    }

    if (object.relations.length) {
      await tx.generationV2Relation.createMany({
        data: object.relations.map((r) => ({
          id: r.id,
          projectId: object.projectId,
          fromKind: r.fromKind,
          fromId: r.fromId,
          toKind: r.toKind,
          toId: r.toId,
          relType: r.relType,
          weight: r.weight,
        })),
      });
    }
  });
}

export async function getKnowledgeObjectBySourceId(
  projectId: string,
  sourceId: string
): Promise<KnowledgeObject | null> {
  const row = await prisma.generationV2KnowledgeObject.findFirst({
    where: { projectId, sourceId },
  });
  return row ? (row.objectJson as KnowledgeObject) : null;
}

export async function listKnowledgeObjectRows(projectId: string) {
  return prisma.generationV2KnowledgeObject.findMany({
    where: { projectId },
    orderBy: { ingestedAt: "desc" },
    include: { source: { select: { title: true, scoresJson: true } } },
  });
}
