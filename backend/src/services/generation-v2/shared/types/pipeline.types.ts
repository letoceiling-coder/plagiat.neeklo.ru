// @ts-nocheck
/** Phase 4A — End-to-End Pipeline types (additive, contracts unchanged). */

export const PIPELINE_PHASE = "4A" as const;

export type PipelineStageId =
  | "research"
  | "discovery"
  | "verification"
  | "knowledge"
  | "evidence_packs"
  | "planning"
  | "writing_packages"
  | "generation_intelligence"
  | "execution"
  | "writer"
  | "section_merge"
  | "chapter_merge"
  | "references"
  | "toc"
  | "docx_export"
  | "document_validation";

export type PipelineStageStatus = "pending" | "running" | "completed" | "failed" | "skipped";

export interface PipelineStageRecord {
  id: PipelineStageId;
  label: string;
  status: PipelineStageStatus;
  progress: number;
  startedAt: string | null;
  finishedAt: string | null;
  elapsedMs: number;
  costUsd: number;
  error: string | null;
}

export interface PipelineMetrics {
  totalElapsedMs: number;
  totalCostUsd: number;
  sectionsWritten: number;
  chaptersMerged: number;
  referencesCount: number;
  totalWords: number;
  avgWordsPerSection: number;
  docxSizeBytes: number;
  qualityScore: number | null;
  tokensIn: number;
  tokensOut: number;
}

export interface PipelineCheckpoint {
  lastCompletedStage: PipelineStageId | null;
  savedAt: string;
  runId: string;
}

export interface AssembledSection {
  sectionId: string;
  taskId: string;
  chapterNum: number;
  sectionNum: number;
  title: string;
  text: string;
  wordCount: number;
  citationsUsed: string[];
}

export interface AssembledChapter {
  chapterNum: number;
  title: string;
  sections: AssembledSection[];
  mergedText: string;
  wordCount: number;
}

export interface PipelineDocument {
  title: string;
  topic: string;
  toc: string;
  references: string;
  body: string;
  chapters: AssembledChapter[];
  metadata: DocumentMetadata;
  validation: DocumentValidationResult;
}

export interface DocumentMetadata {
  author: string;
  workType: string;
  pipelineVersion: string;
  phase: typeof PIPELINE_PHASE;
  generatedAt: string;
  sectionCount: number;
  chapterCount: number;
  referenceCount: number;
  totalWords: number;
  docxKey: string | null;
  docxUrl: string | null;
  docxSizeBytes: number;
}

export interface DocumentValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
}

export interface PipelineRunState {
  runId: string;
  projectId: string;
  topic: string;
  status: "idle" | "running" | "paused" | "completed" | "failed";
  currentStage: PipelineStageId | null;
  overallProgress: number;
  startedAt: string | null;
  finishedAt: string | null;
  stages: PipelineStageRecord[];
  checkpoint: PipelineCheckpoint | null;
  document: PipelineDocument | null;
  metrics: PipelineMetrics;
  error: string | null;
  phase: typeof PIPELINE_PHASE;
}

export interface PipelineRunRequest {
  topic: string;
  workType?: string;
  targetPages?: number;
  domain?: string;
  sessionToken?: string;
  resumeProjectId?: string;
  resume?: boolean;
}

export interface PipelineProgressResponse {
  ok: boolean;
  projectId: string;
  pipeline: PipelineRunState;
}

export interface PipelineDocumentResponse {
  ok: boolean;
  projectId: string;
  document: PipelineDocument | null;
  downloadUrl: string | null;
}
