// @ts-nocheck
import type { ClaimRecord } from "./claim-merger";
import type { ConceptRecord } from "./concept-normalizer";
import type { EntityRecord } from "./canonical-entity-engine";
import type { RelationRecord } from "./relation-normalizer";
import type { ContradictionRecord } from "./contradiction-detector";
import type { DuplicateKnowledgePair } from "./duplicate-detector";

export interface GraphNode {
  id: string;
  kind: "source" | "entity" | "concept" | "claim";
  label: string;
  meta?: Record<string, unknown>;
}

export interface GraphEdge {
  id: string;
  from: string;
  to: string;
  relType: string;
  weight: number;
}

export interface KnowledgeGraphSnapshot {
  nodes: GraphNode[];
  edges: GraphEdge[];
  contradictions: ContradictionRecord[];
  duplicates: DuplicateKnowledgePair[];
  version: string;
  phase: "1C.2";
}

/** Build project knowledge graph without embeddings. */
export function buildKnowledgeGraph(input: {
  sources: Array<{ id: string; title: string; sourceScore: number }>;
  entities: EntityRecord[];
  concepts: ConceptRecord[];
  claims: ClaimRecord[];
  relations: RelationRecord[];
  contradictions: ContradictionRecord[];
  duplicates: DuplicateKnowledgePair[];
}): KnowledgeGraphSnapshot {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];

  for (const s of input.sources) {
    nodes.push({ id: s.id, kind: "source", label: s.title, meta: { sourceScore: s.sourceScore } });
  }
  for (const e of input.entities) {
    nodes.push({
      id: e.id,
      kind: "entity",
      label: e.label,
      meta: { entityType: e.entityType, aliases: e.aliases },
    });
  }
  for (const c of input.concepts) {
    nodes.push({ id: c.id, kind: "concept", label: c.label, meta: { domain: c.domain } });
  }
  for (const cl of input.claims) {
    nodes.push({
      id: cl.id,
      kind: "claim",
      label: cl.text.slice(0, 120),
      meta: { confidence: cl.confidence, polarity: cl.polarity, type: cl.type },
    });
  }

  for (const r of input.relations) {
    edges.push({
      id: r.id,
      from: r.fromId,
      to: r.toId,
      relType: r.relType,
      weight: r.weight,
    });
  }

  return {
    nodes,
    edges,
    contradictions: input.contradictions,
    duplicates: input.duplicates,
    version: "1.0.0",
    phase: "1C.2",
  };
}
