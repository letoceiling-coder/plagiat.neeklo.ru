// @ts-nocheck
/** Phase 2A — Planning layer types (no writer/RAG). */

export interface OutlineSectionSpec {
  number: string;
  title: string;
  targetPages: number;
}

export interface OutlineChapterSpec {
  number: number;
  title: string;
  targetPages: number;
  sections: OutlineSectionSpec[];
  summaryTitle: string;
}

export interface VkrOutlineV2 {
  introduction: { title: string; targetPages: number };
  chapters: OutlineChapterSpec[];
  conclusion: { title: string; targetPages: number };
  bibliography: { title: string; minSources: number };
  appendices: Array<{ title: string }>;
  version: number;
  approvedAt: string | null;
}

export interface SectionPlan {
  sectionNum: string;
  title: string;
  goal: string;
  scope: string;
  expectedClaims: string[];
  expectedEvidencePacks: string[];
  expectedConcepts: string[];
  expectedEntities: string[];
  expectedCitations: string[];
  expectedTables: Array<{ caption: string; purpose: string; dataHint?: string }>;
  expectedFigures: Array<{ kind: "table" | "chart" | "diagram"; caption: string; purpose: string }>;
  expectedConclusion: string;
  targetWords: number;
}

export interface ChapterPlanV2 {
  chapterNum: number;
  title: string;
  goal: string;
  expectedOutcome: string;
  sections: SectionPlan[];
  expectedClaims: string[];
  expectedEvidence: string[];
  expectedSources: string[];
  expectedTables: SectionPlan["expectedTables"];
  expectedFigures: SectionPlan["expectedFigures"];
  expectedTerminology: string[];
  expectedResults: string[];
  experimentSection: boolean;
  constraints: string[];
  targetWords: number;
  status: "draft" | "approved";
  readinessScore: number;
  evidencePackKey: string | null;
  evidencePackId: string | null;
}

export interface CriticIssue {
  code: string;
  message: string;
  severity: "error" | "warning" | "info";
  location?: string;
}

export interface CriticReport {
  ok: boolean;
  issues: CriticIssue[];
  severity: "low" | "medium" | "high";
  iteration: number;
}

export interface OutlineValidationReport {
  ok: boolean;
  outlineScore: number;
  issues: CriticIssue[];
  checkedAt: string;
}

export interface PlanningChapterReadiness {
  chapterNum: number;
  score: number;
  evidencePackCoverage: number;
  claimsMapped: number;
  sectionsComplete: number;
  ready: boolean;
}

export interface PlanningMetrics {
  outlineScore: number;
  outlineVersion: number;
  chapterPlans: number;
  sectionPlans: number;
  criticIterations: number;
  criticIssuesResolved: number;
  validationOk: boolean;
  approvalStatus: "draft" | "approved";
  chapterReadinessAvg: number;
  durationMs: number;
  phase: "2A";
}

export interface PlanningValidationReport {
  ok: boolean;
  errors: CriticIssue[];
  warnings: CriticIssue[];
  sectionCoverage: number;
  checkedAt: string;
}

export interface PlanningLoadResult {
  projectId: string;
  topic: string;
  domain: string | null;
  card: import("./research.types").ResearchCard;
  memory: import("./research.types").ResearchMemory;
  graph: import("../../knowledge/normalization/knowledge-graph-builder").KnowledgeGraphSnapshot | null;
  evidencePacks: import("./evidence-pack.types").EvidencePackV2[];
  topicPack: import("./evidence-pack.types").EvidencePackV2 | null;
  readinessScore: number;
  readinessPassed: boolean;
  chapterReadiness: import("./research-readiness.types").ChapterReadiness[];
  sources: Array<{ id: string; title: string; provider: string }>;
  claims: Array<{ id: string; text: string }>;
  concepts: Array<{ id: string; label: string }>;
  entities: Array<{ id: string; label: string }>;
}

export interface PlanningContext {
  projectId: string;
  topic: string;
  domain: string | null;
  card: import("./research.types").ResearchCard;
  graph: import("../../knowledge/normalization/knowledge-graph-builder").KnowledgeGraphSnapshot | null;
  evidencePacks: import("./evidence-pack.types").EvidencePackV2[];
  topicPack: import("./evidence-pack.types").EvidencePackV2 | null;
  readinessScore: number;
  readinessPassed: boolean;
  chapterReadiness: import("./research-readiness.types").ChapterReadiness[];
  sources: Array<{ id: string; title: string; provider: string }>;
  claims: Array<{ id: string; text: string }>;
  concepts: Array<{ id: string; label: string }>;
  entities: Array<{ id: string; label: string }>;
}

export interface PlanningResult {
  outline: VkrOutlineV2;
  chapterPlans: ChapterPlanV2[];
  metrics: PlanningMetrics;
  validation: PlanningValidationReport;
  outlineValidation: OutlineValidationReport;
  criticHistory: CriticReport[];
}

export interface PlanningApiResponse {
  status: "pending" | "planning" | "ready" | "approved";
  outline: VkrOutlineV2 | null;
  chapterPlans: ChapterPlanV2[];
  metrics: PlanningMetrics | null;
  validation: PlanningValidationReport | null;
  outlineScore: number | null;
  topic: string;
  researchCardSummary: { goal: string; object: string | null; researchQuestions: string[] } | null;
}
