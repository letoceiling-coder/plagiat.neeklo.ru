// @ts-nocheck
import type { KnowledgeValidationReport } from "../../knowledge/normalization/knowledge-validator";

export type WorkflowAction = "proceed" | "retry_discovery" | "retry_verification";

export interface WorkflowDecision {
  action: WorkflowAction;
  proceed: boolean;
  reason: string;
  readinessScore: number;
  threshold: number;
  retryAttempt: number;
}

export interface ChapterReadiness {
  chapterNum: number;
  packKey: string;
  title: string;
  score: number;
  coverage: number;
  confidence: number;
  claimCount: number;
  evidenceCount: number;
  citationCount: number;
  ready: boolean;
}

export interface CoverageDimension {
  label: string;
  ratio: number;
  score: number;
  covered: string[];
  missing: string[];
}

export interface CoverageReport {
  taskCoverage: CoverageDimension;
  objectiveCoverage: CoverageDimension;
  evidenceCoverage: { ratio: number; score: number; claimsWithEvidence: number; totalClaims: number };
  citationCoverage: { ratio: number; score: number; claimsWithCitations: number; totalClaims: number };
}

export interface MissingEvidenceItem {
  kind: "task" | "objective" | "concept" | "chapter" | "claim";
  label: string;
  reason: string;
  chapterNum?: number;
}

export interface SourceBalanceEntry {
  sourceId: string;
  title: string;
  provider: string;
  claimCount: number;
  evidenceCount: number;
  share: number;
}

export interface SourceBalanceReport {
  score: number;
  balanceRatio: number;
  dominantShare: number;
  underrepresented: SourceBalanceEntry[];
  distribution: SourceBalanceEntry[];
}

export interface EvidenceDiversityReport {
  score: number;
  uniqueEvidenceTypes: number;
  uniqueProviders: number;
  uniqueClaimTypes: number;
  evidenceTypeCounts: Record<string, number>;
}

export interface ResearchCompletenessReport {
  score: number;
  knowledgeCompleteness: number;
  packCoverage: number;
  validationOk: boolean;
  gaps: string[];
}

export interface ResearchReadinessMetrics {
  readinessScore: number;
  threshold: number;
  passed: boolean;
  taskCoverage: number;
  objectiveCoverage: number;
  evidenceCoverage: number;
  citationCoverage: number;
  evidenceDiversity: number;
  sourceBalance: number;
  chapterReadinessAvg: number;
  researchCompleteness: number;
  verifiedSources: number;
  minSources: number;
  durationMs: number;
  phase: "1C.4";
}

export interface ResearchReadinessReport {
  projectId: string;
  topic: string;
  readinessScore: number;
  threshold: number;
  passed: boolean;
  metrics: ResearchReadinessMetrics;
  coverage: CoverageReport;
  chapterReadiness: ChapterReadiness[];
  missingEvidence: MissingEvidenceItem[];
  sourceBalance: SourceBalanceReport;
  evidenceDiversity: EvidenceDiversityReport;
  researchCompleteness: ResearchCompletenessReport;
  knowledgeValidation: KnowledgeValidationReport | null;
  decision: WorkflowDecision;
  generatedAt: string;
  phase: "1C.4";
}

export interface ResearchReadinessResult {
  report: ResearchReadinessReport;
  metrics: ResearchReadinessMetrics;
  decision: WorkflowDecision;
}

export interface ResearchReadinessApiResponse {
  status: "pending" | "ready" | "failed";
  report: ResearchReadinessReport | null;
  metrics: ResearchReadinessMetrics | null;
  decision: WorkflowDecision | null;
}
