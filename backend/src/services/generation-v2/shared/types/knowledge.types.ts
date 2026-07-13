// @ts-nocheck
import type { SourceVerificationV2 } from "./verification.types";

export interface KnowledgeSourceRef {
  id: string;
  title: string;
  authors: string[];
  year: number | null;
  publisher: string | null;
  url: string | null;
  sourceType: string;
  provider: string;
  excerpt: string;
  verification: SourceVerificationV2 | null;
  sourceScore: number;
}

export interface KnowledgeClaim {
  id: string;
  text: string;
  type: "numeric" | "factual" | "attribution" | "legal" | "methodological";
  polarity: "supports" | "contradicts" | "neutral";
  confidence: number;
  origin: "source";
}

export interface KnowledgeEntity {
  id: string;
  label: string;
  entityType: "person" | "organization" | "law" | "concept" | "technology" | "metric" | "location";
  aliases: string[];
}

export interface KnowledgeConcept {
  id: string;
  label: string;
  domain: string | null;
  fromOntology: boolean;
  depth: number;
}

export interface KnowledgeRelation {
  id: string;
  fromKind: "entity" | "concept" | "claim" | "source";
  fromId: string;
  toKind: "entity" | "concept" | "claim" | "source";
  toId: string;
  relType: string;
  weight: number;
}

export interface KnowledgeEvidence {
  id: string;
  claimId: string;
  excerpt: string;
  matchScore: number;
  matchMethod: "lexical" | "semantic" | "exact_quote" | "numeric";
}

export interface KnowledgeObjectMetadata {
  extractedAt: string;
  extractorVersion: string;
  topic: string;
  domain: string;
  language: string | null;
  claimCount: number;
  entityCount: number;
  conceptCount: number;
  relationCount: number;
  evidenceCount: number;
  phase: "1C.1";
}

/** Structured knowledge unit — no chunks/embeddings in Phase 1C.1. */
export interface KnowledgeObject {
  id: string;
  projectId: string;
  source: KnowledgeSourceRef;
  summary: string;
  claims: KnowledgeClaim[];
  entities: KnowledgeEntity[];
  concepts: KnowledgeConcept[];
  relations: KnowledgeRelation[];
  evidence: KnowledgeEvidence[];
  metadata: KnowledgeObjectMetadata;
}

export interface KnowledgeIngestStats {
  knowledgeObjects: number;
  claims: number;
  entities: number;
  concepts: number;
  relations: number;
  evidence: number;
  skipped: number;
  failed: number;
  durationMs: number;
  avgClaimsPerSource: number;
}

export interface KnowledgeListItem {
  id: string;
  sourceId: string;
  sourceTitle: string;
  summary: string;
  status: string;
  sourceScore: number;
  claimCount: number;
  entityCount: number;
  conceptCount: number;
  relationCount: number;
  evidenceCount: number;
  ingestedAt: string;
}

export interface KnowledgeListResponse {
  items: KnowledgeListItem[];
  status: "pending" | "ingesting" | "ready" | "empty";
  metrics: KnowledgeMetricsResponse | null;
}

export interface KnowledgeMetricsResponse {
  knowledgeObjects: number;
  claims: number;
  entities: number;
  relations: number;
  concepts: number;
  evidence: number;
  avgClaimsPerSource: number;
  avgEntitiesPerSource: number;
  avgRelationsPerSource: number;
  ingestDurationMs: number | null;
  /** Phase 1C.2 normalization metrics (when graph built) */
  canonicalEntities?: number;
  aliases?: number;
  mergedClaims?: number;
  contradictions?: number;
  duplicateKnowledge?: number;
  graphNodes?: number;
  graphEdges?: number;
}

export interface KnowledgeDetailResponse {
  object: KnowledgeObject;
}

export interface SourceIngestInput {
  id: string;
  projectId: string;
  title: string;
  authors: string[];
  year: number | null;
  publisher: string | null;
  url: string | null;
  provider: string;
  sourceType: string;
  parsedExcerpt: string | null;
  verification: string;
  verificationV2: unknown;
  scoresJson: unknown;
  userExcluded: boolean;
}

export interface ExtractionContext {
  topic: string;
  domain: string;
  keyConcepts: string[];
}

export interface NormalizationMetrics {
  mergedClaims: number;
  mergedEvidence: number;
  canonicalEntities: number;
  aliases: number;
  contradictions: number;
  duplicateKnowledge: number;
  graphNodes: number;
  graphEdges: number;
  conceptMerged: number;
  relationsDeduped: number;
  durationMs: number;
  valid: boolean;
  phase: "1C.2";
}

export interface KnowledgeGraphNode {
  id: string;
  kind: "source" | "entity" | "concept" | "claim";
  label: string;
  meta?: Record<string, unknown>;
}

export interface KnowledgeGraphEdge {
  id: string;
  from: string;
  to: string;
  relType: string;
  weight: number;
}

export interface KnowledgeContradiction {
  claimAId: string;
  claimBId: string;
  reason: string;
  severity: "high" | "medium" | "low";
}

export interface KnowledgeDuplicatePair {
  objectAId: string;
  objectBId: string;
  sourceAId: string;
  sourceBId: string;
  similarity: number;
  reason: string;
}

export interface KnowledgeGraphSnapshot {
  nodes: KnowledgeGraphNode[];
  edges: KnowledgeGraphEdge[];
  contradictions: KnowledgeContradiction[];
  duplicates: KnowledgeDuplicatePair[];
  version: string;
  phase: "1C.2";
}

export interface KnowledgeValidationIssue {
  code: string;
  severity: "error" | "warning";
  message: string;
}

export interface KnowledgeValidationReport {
  valid: boolean;
  errors: KnowledgeValidationIssue[];
  warnings: KnowledgeValidationIssue[];
  checkedAt: string;
}

export interface KnowledgeGraphResponse {
  graph: KnowledgeGraphSnapshot;
  metrics: NormalizationMetrics | null;
  validation: KnowledgeValidationReport | null;
}

export interface KnowledgeNormalizationResponse {
  status: "pending" | "normalizing" | "ready";
  metrics: NormalizationMetrics | null;
  validation: KnowledgeValidationReport | null;
}
