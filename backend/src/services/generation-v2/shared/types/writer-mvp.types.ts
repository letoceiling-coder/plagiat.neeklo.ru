// @ts-nocheck
/** Phase 3A — Writer MVP production types (single section, stub-claude via runtime). */

export const WRITER_MVP_PHASE = "3A" as const;

export interface WriterMvpTokenUsage {
  input: number;
  output: number;
  total: number;
}

/** JSON payload from Provider Adapter (validated before WriterOutput). */
export interface WriterProviderJsonPayload {
  generatedText: string;
  sectionId: string;
  citationsUsed: string[];
  claimsCovered: string[];
}

export interface WriterMvpOutput {
  generatedText: string;
  sectionId: string;
  citationsUsed: string[];
  claimsCovered: string[];
  tokenUsage: WriterMvpTokenUsage;
  elapsedTime: number;
  model: string;
  qualityStub: number;
  artifactId: string;
  taskId: string;
  projectId: string;
  chapterNum: number;
  sectionTitle: string;
  wordCount: number;
  phase: typeof WRITER_MVP_PHASE;
}

export interface WriterMvpArtifact {
  id: string;
  kind: "writer_draft";
  sectionId: string;
  taskId: string;
  projectId: string;
  generatedText: string;
  citationsUsed: string[];
  claimsCovered: string[];
  model: string;
  createdAt: string;
  phase: typeof WRITER_MVP_PHASE;
}

export interface WriterMvpMetrics {
  runs: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalElapsedMs: number;
  avgElapsedMs: number;
  lastRunAt: string | null;
  lastSectionId: string | null;
  model: string;
  phase: typeof WRITER_MVP_PHASE;
}

export interface WriterMvpRunResult {
  ok: boolean;
  input: import("./writer-platform.types").WriterInput;
  output: WriterMvpOutput;
  artifact: WriterMvpArtifact;
  orchestrator: WriterOrchestratorHandoff;
  phase: typeof WRITER_MVP_PHASE;
}

/** Handoff shape for Execution Orchestrator (Phase 2D) — no orchestrator changes in 3A. */
export interface WriterOrchestratorHandoff {
  taskId: string;
  artifactId: string;
  sectionId: string;
  ok: boolean;
  wordCount: number;
  elapsedTime: number;
}

export interface WriterMvpValidationIssue {
  code: string;
  message: string;
}

export interface WriterMvpApiResult {
  status: "idle" | "ready" | "running" | "completed" | "failed";
  result: WriterMvpRunResult | null;
  metrics: WriterMvpMetrics;
  error: string | null;
}

export interface WriterMvpLoadContext {
  projectId: string;
  topic: string;
  taskId: string;
  generationTask: import("./generation-intelligence.types").GenerationTask;
  writingPackage: import("./writing.types").WritingPackage;
}
