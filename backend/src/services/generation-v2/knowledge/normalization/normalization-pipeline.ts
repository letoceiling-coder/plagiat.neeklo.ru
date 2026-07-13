// @ts-nocheck
import { randomUUID } from "crypto";
import { buildCanonicalEntities, type EntityRecord } from "./canonical-entity-engine";
import { resolveAliases } from "./alias-resolver";
import { normalizeConcepts, type ConceptRecord } from "./concept-normalizer";
import { normalizeRelations, type RelationRecord } from "./relation-normalizer";
import { mergeClaims, type ClaimRecord } from "./claim-merger";
import { mergeEvidence, type EvidenceRecord } from "./evidence-merger";
import { detectDuplicateKnowledge, type KnowledgeObjectRef } from "./duplicate-detector";
import { detectContradictions } from "./contradiction-detector";
import { propagateConfidence } from "./confidence-propagation";
import { buildKnowledgeGraph } from "./knowledge-graph-builder";
import { validateKnowledgeGraph } from "./knowledge-validator";
import { buildNormalizationMetrics } from "./normalization-metrics";
import type { KnowledgeGraphSnapshot, KnowledgeValidationReport, NormalizationMetrics } from "../../shared/types/knowledge.types";

export interface NormalizationPipelineInput {
  projectId: string;
  sources: Array<{ id: string; title: string; sourceScore: number }>;
  entities: EntityRecord[];
  concepts: ConceptRecord[];
  claims: ClaimRecord[];
  relations: RelationRecord[];
  evidence: EvidenceRecord[];
  knowledgeObjects: KnowledgeObjectRef[];
}

export interface NormalizationPipelineResult {
  entities: EntityRecord[];
  concepts: ConceptRecord[];
  claims: ClaimRecord[];
  relations: RelationRecord[];
  evidence: EvidenceRecord[];
  entityIdMap: Map<string, string>;
  conceptIdMap: Map<string, string>;
  claimIdMap: Map<string, string>;
  graph: KnowledgeGraphSnapshot;
  validation: KnowledgeValidationReport;
  metrics: NormalizationMetrics;
}

export function runNormalizationPipeline(input: NormalizationPipelineInput): NormalizationPipelineResult {
  const started = Date.now();

  const canonical = buildCanonicalEntities(input.entities);
  const aliasRes = resolveAliases(input.entities, canonical.idMap);
  const entityIdMap = aliasRes.idMap;

  const conceptNorm = normalizeConcepts(input.concepts);
  const claimMerge = mergeClaims(input.claims);
  const evidenceMerge = mergeEvidence(input.evidence, claimMerge.idMap);

  let claims = claimMerge.claims;
  const contradictions = detectContradictions(claims);
  const contradictedIds = new Set<string>();
  for (const c of contradictions) {
    contradictedIds.add(c.claimAId);
    contradictedIds.add(c.claimBId);
  }
  claims = propagateConfidence(claims, claimMerge.mergeGroups, contradictedIds);

  const relationNorm = normalizeRelations(
    input.relations,
    entityIdMap,
    conceptNorm.idMap,
    claimMerge.idMap
  );

  const duplicates = detectDuplicateKnowledge(input.knowledgeObjects);

  const graph = buildKnowledgeGraph({
    sources: input.sources,
    entities: canonical.entities,
    concepts: conceptNorm.concepts,
    claims,
    relations: relationNorm.relations,
    contradictions,
    duplicates,
  });

  const validation = validateKnowledgeGraph(graph);
  const metrics = buildNormalizationMetrics({
    graph,
    validation,
    mergedClaims: claimMerge.mergedCount,
    mergedEvidence: evidenceMerge.mergedCount,
    canonicalEntities: canonical.canonicalCount,
    aliasCount: canonical.aliasCount + aliasRes.extraAliases,
    durationMs: Date.now() - started,
  });
  metrics.conceptMerged = conceptNorm.merged;
  metrics.relationsDeduped = relationNorm.deduped;

  return {
    entities: canonical.entities,
    concepts: conceptNorm.concepts,
    claims,
    relations: relationNorm.relations,
    evidence: evidenceMerge.evidence,
    entityIdMap,
    conceptIdMap: conceptNorm.idMap,
    claimIdMap: claimMerge.idMap,
    graph,
    validation,
    metrics,
  };
}

/** In-memory benchmark helper without DB. */
export function runNormalizationBenchmarkSample(): NormalizationMetrics {
  const entities: EntityRecord[] = [
    { id: randomUUID(), label: "Иванов И.И.", entityType: "person", aliases: [] },
    { id: randomUUID(), label: "Иванов И И", entityType: "person", aliases: [] },
    { id: randomUUID(), label: "CyberLeninka", entityType: "organization", aliases: [] },
    { id: randomUUID(), label: "cyberleninka", entityType: "organization", aliases: [] },
  ];
  const concepts: ConceptRecord[] = [
    { id: randomUUID(), label: "Эффективность", domain: "economics", fromOntology: true, depth: 0 },
    { id: randomUUID(), label: "эффективность", domain: "economics", fromOntology: false, depth: 1 },
  ];
  const c1 = randomUUID();
  const c2 = randomUUID();
  const claims: ClaimRecord[] = [
    { id: c1, text: "Цифровизация повышает эффективность управленческих решений в организации.", type: "factual", polarity: "supports", confidence: 0.7, sourceId: "s1" },
    { id: c2, text: "Цифровизация повышает эффективность управленческих решений.", type: "factual", polarity: "supports", confidence: 0.65, sourceId: "s2" },
    { id: randomUUID(), text: "Цифровизация снижает эффективность управленческих решений при ошибках внедрения.", type: "factual", polarity: "supports", confidence: 0.6, sourceId: "s3" },
  ];

  const result = runNormalizationPipeline({
    projectId: "bench",
    sources: [{ id: "s1", title: "Статья A", sourceScore: 70 }],
    entities,
    concepts,
    claims,
    relations: [
      { id: randomUUID(), fromKind: "claim", fromId: c1, toKind: "entity", toId: entities[0].id, relType: "about", weight: 0.8 },
    ],
    evidence: [
      { id: randomUUID(), claimId: c1, sourceId: "s1", excerpt: "повышает эффективность", matchScore: 0.9, matchMethod: "lexical" },
      { id: randomUUID(), claimId: c2, sourceId: "s2", excerpt: "повышает эффективность", matchScore: 0.85, matchMethod: "lexical" },
    ],
    knowledgeObjects: [
      { id: "ko1", sourceId: "s1", title: "Статья A", summary: "О цифровизации" },
      { id: "ko2", sourceId: "s2", title: "Статья A — копия", summary: "О цифровизации управления" },
    ],
  });

  return result.metrics;
}
