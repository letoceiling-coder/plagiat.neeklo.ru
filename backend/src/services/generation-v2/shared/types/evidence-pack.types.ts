// @ts-nocheck
export interface EvidencePackCitation {
  label: string;
  sourceId: string;
  title: string;
  authors: string[];
  year: number | null;
  url: string | null;
}

export interface EvidencePackClaim {
  id: string;
  text: string;
  type: string;
  confidence: number;
  rankScore: number;
}

export interface EvidencePackEvidenceItem {
  id: string;
  claimId: string;
  sourceId: string;
  excerpt: string;
  matchScore: number;
  matchMethod: string;
  rankScore: number;
}

export interface EvidencePackEntity {
  id: string;
  label: string;
  entityType: string;
}

export interface EvidencePackConcept {
  id: string;
  label: string;
  domain: string | null;
}

export interface EvidencePackRelation {
  id: string;
  fromKind: string;
  fromId: string;
  toKind: string;
  toId: string;
  relType: string;
  weight: number;
}

/** Full Evidence Pack (Phase 1C.3) — no chunks/embeddings. */
export interface EvidencePackV2 {
  id: string;
  projectId: string;
  packType: "topic" | "chapter" | "source";
  packKey: string;
  topic: string;
  summary: string;
  claims: EvidencePackClaim[];
  evidence: EvidencePackEvidenceItem[];
  entities: EvidencePackEntity[];
  concepts: EvidencePackConcept[];
  relations: EvidencePackRelation[];
  citations: EvidencePackCitation[];
  confidence: number;
  coverage: number;
  rankedScore: number;
  metadata: {
    phase: "1C.3";
    builtAt: string;
    chapterNum?: number;
    sourceId?: string;
  };
}

export interface CoverageAnalysis {
  ratio: number;
  coveredConcepts: string[];
  missingConcepts: string[];
  claimsPerConcept: Record<string, number>;
}

export interface MissingKnowledgeItem {
  kind: "concept" | "task" | "entity";
  label: string;
  reason: string;
}

export interface EvidencePackStats {
  packCount: number;
  topicPacks: number;
  chapterPacks: number;
  sourcePacks: number;
  coverage: number;
  avgConfidence: number;
  knowledgeCompleteness: number;
  missingKnowledge: MissingKnowledgeItem[];
  durationMs: number;
  phase: "1C.3";
}

export interface EvidencePackListItem {
  id: string;
  packType: string;
  packKey: string;
  topic: string;
  summary: string;
  confidence: number;
  coverage: number;
  rankedScore: number;
  claimCount: number;
  evidenceCount: number;
  citationCount: number;
}

export interface EvidencePackListResponse {
  items: EvidencePackListItem[];
  status: "pending" | "building" | "ready" | "empty";
  stats: EvidencePackStats | null;
}

export interface EvidencePackMetricsResponse extends EvidencePackStats {
  avgCoverage: number;
}

export interface EvidenceValidationIssue {
  code: string;
  severity: "error" | "warning";
  message: string;
  packId?: string;
}

export interface EvidenceValidationReport {
  valid: boolean;
  errors: EvidenceValidationIssue[];
  warnings: EvidenceValidationIssue[];
  checkedAt: string;
}

export interface PackBuildContext {
  projectId: string;
  topic: string;
  domain: string;
  keyConcepts: string[];
  tasks: string[];
  object: string | null;
}
