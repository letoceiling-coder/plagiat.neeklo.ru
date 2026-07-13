// @ts-nocheck
import { randomUUID } from "crypto";
import type {
  KnowledgeClaim,
  KnowledgeConcept,
  KnowledgeEntity,
  KnowledgeRelation,
} from "../../shared/types/knowledge.types";

function wordOverlap(a: string, b: string): number {
  const aw = new Set(a.toLowerCase().split(/\s+/).filter((w) => w.length > 4));
  let hits = 0;
  for (const w of b.toLowerCase().split(/\s+/).filter((w) => w.length > 4)) {
    if (aw.has(w)) hits++;
  }
  return hits;
}

export function extractRelations(
  sourceId: string,
  claims: KnowledgeClaim[],
  entities: KnowledgeEntity[],
  concepts: KnowledgeConcept[]
): KnowledgeRelation[] {
  const relations: KnowledgeRelation[] = [];

  for (const claim of claims) {
    relations.push({
      id: randomUUID(),
      fromKind: "source",
      fromId: sourceId,
      toKind: "claim",
      toId: claim.id,
      relType: "contains",
      weight: 1,
    });

    for (const entity of entities) {
      if (claim.text.toLowerCase().includes(entity.label.toLowerCase().slice(0, Math.min(20, entity.label.length)))) {
        relations.push({
          id: randomUUID(),
          fromKind: "claim",
          fromId: claim.id,
          toKind: "entity",
          toId: entity.id,
          relType: "about",
          weight: 0.85,
        });
      }
    }

    for (const concept of concepts) {
      if (wordOverlap(claim.text, concept.label) >= 1) {
        relations.push({
          id: randomUUID(),
          fromKind: "claim",
          fromId: claim.id,
          toKind: "concept",
          toId: concept.id,
          relType: "supports",
          weight: 0.75,
        });
      }
    }
  }

  for (const entity of entities) {
    for (const concept of concepts) {
      if (wordOverlap(entity.label, concept.label) >= 1 || entity.entityType === "concept") {
        relations.push({
          id: randomUUID(),
          fromKind: "entity",
          fromId: entity.id,
          toKind: "concept",
          toId: concept.id,
          relType: "instance_of",
          weight: 0.6,
        });
      }
    }
  }

  return relations;
}
