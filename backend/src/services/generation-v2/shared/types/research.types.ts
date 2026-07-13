// @ts-nocheck
/** Research subgraph types — Architecture Freeze SCHEMAS.md */

export interface PayloadMeta {
  schemaVersion: string;
  nodeId?: string;
  projectId: string;
  producedAt: string;
}

export interface TaxonomyResult {
  domain: string;
  subdomain: string;
  academicField: string;
  speciality: string;
  specialization: string;
  confidence: number;
}

export interface ResearchCard {
  domain: string;
  subdomain: string;
  academicField: string;
  speciality: string;
  specialization: string;
  object: string | null;
  subject: string;
  goal: string;
  tasks: string[];
  methods: string[];
  researchType: "theoretical" | "empirical" | "mixed" | "engineering" | "legal";
  researchQuestions: string[];
  hypothesis: string | null;
  novelty: string;
  practicalValue: string;
  limitations: string[];
  expectedResults: string[];
  practicalPart: string;
  experimentType: "none" | "survey" | "case_study" | "prototype" | "ab_test" | "expert_review" | "mixed";
  keyConcepts: string[];
  keywords: string[];
  technologies: string[];
  requiredStandards: string[];
  requiredLaws: string[];
  legalBase: string[];
  expectedStructure: string;
  confidence: Record<string, number>;
  version: number;
  approvedAt: string | null;
}

export interface OntologyNode {
  id: string;
  label: string;
  kind: "domain" | "concept" | "method" | "standard" | "law";
  depth: number;
}

export interface OntologyEdge {
  from: string;
  to: string;
  rel: "part_of" | "related_to" | "requires" | "implements";
}

export interface OntologyTree {
  root: string;
  nodes: OntologyNode[];
  edges: OntologyEdge[];
}

export interface ConceptGraphNode {
  id: string;
  label: string;
  weight: number;
}

export interface ConceptGraphEdge {
  from: string;
  to: string;
  rel: string;
  weight: number;
}

export interface ConceptGraph {
  nodes: ConceptGraphNode[];
  edges: ConceptGraphEdge[];
  keyConceptIds: string[];
}

export interface SearchGraphNode {
  id: string;
  label: string;
  kind: "concept" | "keyword" | "technology" | "object";
}

export interface SearchGraphQueryEdge {
  from: string;
  to: string;
  query: string;
  weight: number;
}

export interface SearchGraph {
  nodes: SearchGraphNode[];
  queryEdges: SearchGraphQueryEdge[];
  weightedQueries: { query: string; weight: number }[];
}

export interface SearchPlanPass {
  id: string;
  priority: number;
  queries: string[];
  providers?: string[];
  limit: number;
}

export interface SearchPlan {
  passes: SearchPlanPass[];
  stopConditions: {
    minVerifiedSources: number;
    minCompositeScore: number;
    maxPasses: number;
  };
}

export interface ResearchMemory {
  taxonomy: TaxonomyResult;
  researchCard: ResearchCard;
  ontology: OntologyTree;
  conceptGraph: ConceptGraph;
  searchGraph: SearchGraph;
  searchPlan: SearchPlan;
  searchPassStats: unknown[];
  sourceDiscoverySummary: Record<string, unknown> | null;
  sourceVerificationReport?: import("./verification.types").VerificationReport | null;
  sourceVerificationAvgMs?: number | null;
  knowledgeNormalizationStats?: import("./knowledge.types").NormalizationMetrics | null;
  evidencePackStats?: import("./evidence-pack.types").EvidencePackStats | null;
  evidencePackValidation?: import("./evidence-pack.types").EvidenceValidationReport | null;
  researchReadinessReport?: import("./research-readiness.types").ResearchReadinessReport | null;
  researchReadinessMetrics?: import("./research-readiness.types").ResearchReadinessMetrics | null;
  researchReadinessDecision?: import("./research-readiness.types").WorkflowDecision | null;
  knowledgeIngestStats: Record<string, unknown> | null;
  frozenAt: string | null;
}

export interface ResearchCardApiResponse {
  card: ResearchCard | null;
  ontology: OntologyTree | null;
  conceptGraph: ConceptGraph | null;
  searchGraph: SearchGraph | null;
  searchPlan: SearchPlan | null;
  status: "building" | "ready" | "approved";
  sourcesPreview: { count: number; avgScore: number | null };
}

export interface CardValidationResult {
  ok: boolean;
  issues: string[];
  patches?: Partial<ResearchCard>;
}
