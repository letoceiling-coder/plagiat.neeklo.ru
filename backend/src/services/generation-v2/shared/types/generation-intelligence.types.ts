// @ts-nocheck
/** Phase 2C — Generation intelligence types (no LLM execution). */

import type { WritingPackage, TokenBudget } from "./writing.types";

export interface RetryPolicy {
  maxRetries: number;
  backoffMs: number;
  retryOn: Array<"validation_fail" | "token_overflow" | "cost_cap" | "timeout">;
}

export interface MergePolicy {
  strategy: "sequential_concat" | "chapter_bundle";
  chapterMerge: "section_order" | "priority_order";
  dedupeCitations: boolean;
  preserveSectionBoundaries: boolean;
}

export interface HumanizerStrategy {
  enabled: boolean;
  passCount: number;
  techniques: Array<"synonym_variation" | "sentence_split" | "connector_diversity" | "passive_active_mix">;
  targetHumanScore: number;
}

export interface AntiAiStrategy {
  enabled: boolean;
  rules: Array<"citation_density" | "terminology_consistency" | "structural_variation" | "source_anchoring">;
  minCitationPerSection: number;
  avoidGenericPhrases: boolean;
}

export interface GenerationTask {
  id: string;
  projectId: string;
  writingPackage: WritingPackage;
  targetModel: string;
  promptVersion: string;
  tokenBudget: TokenBudget;
  expectedLength: number;
  retryPolicy: RetryPolicy;
  mergePolicy: MergePolicy;
  priority: number;
  dependencies: string[];
  estimatedCostUsd: number;
  estimatedTimeMs: number;
  parallelGroup: number;
  dagNodeId: string;
  humanizerStrategy: HumanizerStrategy;
  antiAiStrategy: AntiAiStrategy;
  phase: "2C";
}

export interface GenerationDagNode {
  id: string;
  taskId: string;
  label: string;
  parallelGroup: number;
  dependencies: string[];
}

export interface GenerationDagEdge {
  from: string;
  to: string;
  kind: "dependency" | "merge";
}

export interface GenerationDAG {
  nodes: GenerationDagNode[];
  edges: GenerationDagEdge[];
  parallelWaves: number;
  criticalPathMs: number;
}

export interface TokenDistribution {
  totalInput: number;
  totalOutput: number;
  byChapter: Record<string, { input: number; output: number }>;
  byKind: Record<string, { input: number; output: number }>;
  avgInputPerTask: number;
  avgOutputPerTask: number;
}

export interface GenerationMetrics {
  taskCount: number;
  totalEstimatedCostUsd: number;
  totalEstimatedTimeMs: number;
  parallelWaves: number;
  criticalPathMs: number;
  tokenDistribution: TokenDistribution;
  modelsUsed: Record<string, number>;
  avgCostPerTask: number;
  validationOk: boolean;
  durationMs: number;
  phase: "2C";
}

export interface GenerationValidationIssue {
  code: string;
  message: string;
  severity: "error" | "warning";
  taskId?: string;
}

export interface GenerationValidationReport {
  ok: boolean;
  errors: GenerationValidationIssue[];
  warnings: GenerationValidationIssue[];
  tasksValidated: number;
  checkedAt: string;
}

export interface GenerationIntelligenceResult {
  tasks: GenerationTask[];
  dag: GenerationDAG;
  metrics: GenerationMetrics;
  validation: GenerationValidationReport;
}

export interface GenerationLoadContext {
  projectId: string;
  topic: string;
  writingPackages: WritingPackage[];
  projectCostCapUsd: number;
  projectTokenCap: number;
}

export interface GenerationApiResponse {
  status: "pending" | "ready";
  tasks: GenerationTask[];
  dag: GenerationDAG | null;
  metrics: GenerationMetrics | null;
  validation: GenerationValidationReport | null;
}
