// @ts-nocheck
/** Phase 2B — Writing preparation types (no LLM writer/RAG). */

import type { ChapterPlanV2, SectionPlan, VkrOutlineV2 } from "./planning.types";
import type { ResearchCard, ResearchMemory } from "./research.types";
import type { EvidencePackV2 } from "./evidence-pack.types";
import type { KnowledgeGraphSnapshot } from "../../knowledge/normalization/knowledge-graph-builder";

export interface CardBrief {
  goal: string;
  object: string | null;
  subject: string;
  researchType: ResearchCard["researchType"];
  keyConcepts: string[];
  tasks: string[];
  researchQuestions: string[];
}

export interface ResolvedCitation {
  label: string;
  sourceId: string;
  title: string;
  authors: string[];
  year: number | null;
  url: string | null;
}

export interface PackedClaim {
  id: string;
  text: string;
  type?: string;
  confidence?: number;
}

export interface PackedEvidence {
  id: string;
  claimId: string;
  sourceId: string;
  excerpt: string;
  rankScore?: number;
}

export interface SectionMemorySlice {
  sectionId: string;
  title: string;
  goal: string;
  scope: string;
  expectedConclusion: string;
  terminology: string[];
  chapterNum: number | null;
  sectionNum: number | null;
}

export interface ProjectMemorySlice {
  rollingSummary: string;
  glossary: Record<string, string>;
  outlineVersion: number;
  topic: string;
}

export interface TokenBudgetBreakdown {
  cardBrief: number;
  chapterPlan: number;
  sectionPlan: number;
  claims: number;
  evidence: number;
  entities: number;
  concepts: number;
  citations: number;
  memories: number;
  contextSummary: number;
  other: number;
}

export interface TokenBudget {
  total: number;
  used: number;
  remaining: number;
  maxOutput: number;
  breakdown: TokenBudgetBreakdown;
}

export interface PromptPack {
  systemRules: string[];
  cardBrief: CardBrief;
  sectionDirectives: string[];
  evidenceExcerpts: string[];
  citationGuide: string[];
  constraints: string[];
}

/** Full writing package for one section (future writer input). */
export interface WritingPackage {
  id: string;
  projectId: string;
  sectionId: string | null;
  chapterNum: number | null;
  sectionNum: number | null;
  kind: string;
  priority: number;
  researchCard: CardBrief;
  knowledgeGraph: KnowledgeGraphSnapshot | null;
  evidencePacks: EvidencePackV2[];
  chapterPlan: ChapterPlanV2 | null;
  sectionPlan: SectionPlan | null;
  claims: PackedClaim[];
  evidence: PackedEvidence[];
  entities: Array<{ id: string; label: string; entityType?: string }>;
  concepts: Array<{ id: string; label: string }>;
  citations: ResolvedCitation[];
  projectMemory: ProjectMemorySlice;
  researchMemory: Partial<ResearchMemory>;
  sectionMemory: SectionMemorySlice;
  contextSummary: string;
  promptPack: PromptPack;
  tokenBudget: TokenBudget;
  sizeBytes: number;
  phase: "2B";
  builtAt: string;
}

export interface ChapterWritingPackage {
  chapterNum: number;
  title: string;
  chapterPlan: ChapterPlanV2;
  evidencePack: EvidencePackV2 | null;
  sections: WritingPackage[];
  contextSummary: string;
  tokenBudget: TokenBudget;
  priority: number;
  readinessScore: number;
  sizeBytes: number;
}

export interface SectionReadiness {
  sectionId: string | null;
  sectionKey: string;
  title: string;
  score: number;
  ready: boolean;
  hasClaims: boolean;
  hasEvidence: boolean;
  hasSectionPlan: boolean;
  tokenWithinBudget: boolean;
}

export interface WritingReadinessReport {
  score: number;
  threshold: number;
  passed: boolean;
  planningReady: boolean;
  outlineApproved: boolean;
  evidencePacksReady: boolean;
  chapterPlansReady: boolean;
  sectionReadinessAvg: number;
  sectionsReady: number;
  sectionsTotal: number;
  chaptersReady: number;
  checkedAt: string;
}

export interface WritingMetrics {
  writingReadinessScore: number;
  chapterPackages: number;
  sectionPackages: number;
  avgPackageSizeBytes: number;
  totalTokenBudget: number;
  avgTokenUsed: number;
  avgTokenRemaining: number;
  validationOk: boolean;
  durationMs: number;
  phase: "2B";
}

export interface WritingValidationIssue {
  code: string;
  message: string;
  severity: "error" | "warning";
  location?: string;
}

export interface WritingValidationReport {
  ok: boolean;
  errors: WritingValidationIssue[];
  warnings: WritingValidationIssue[];
  packagesValidated: number;
  checkedAt: string;
}

export interface WritingPreparationResult {
  readiness: WritingReadinessReport;
  chapterPackages: ChapterWritingPackage[];
  metrics: WritingMetrics;
  validation: WritingValidationReport;
}

export interface WritingLoadContext {
  projectId: string;
  topic: string;
  domain: string | null;
  card: ResearchCard;
  researchMemory: ResearchMemory;
  projectMemoryJson: Record<string, unknown>;
  outline: VkrOutlineV2 | null;
  graph: KnowledgeGraphSnapshot | null;
  evidencePacks: EvidencePackV2[];
  chapterPlans: ChapterPlanV2[];
  sections: Array<{
    id: string;
    kind: string;
    chapterNum: number | null;
    sectionNum: number | null;
    sortOrder: number;
    title: string;
    targetWords: number;
    memorySnapshot: SectionPlan | null;
    chapterPlanId: string | null;
  }>;
  claims: Array<{ id: string; text: string; type?: string; confidence?: number }>;
  evidence: Array<{ id: string; claimId: string; sourceId: string; excerpt: string; rankScore?: number }>;
  entities: Array<{ id: string; label: string; entityType?: string }>;
  concepts: Array<{ id: string; label: string }>;
  sources: Array<{ id: string; title: string; authors: string[]; year: number | null; url: string | null }>;
}

export interface WritingApiResponse {
  status: "pending" | "ready";
  readiness: WritingReadinessReport | null;
  chapterPackages: ChapterWritingPackage[];
  metrics: WritingMetrics | null;
  validation: WritingValidationReport | null;
}
