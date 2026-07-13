// @ts-nocheck
export {
  runWriterMvpPhase3A,
  getWriterMvpResultResponse,
  getWriterMvpMetricsResponse,
  getWriterMvpPreviewResponse,
} from "./writer-handler";

export { runWriterMvp, createEmptyWriterMvpMetrics, accumulateMetrics } from "./writer-engine";
export { buildWriterInputFromTask, pickSectionTask } from "./writer-input-builder";
export {
  stubClaudeWriterAdapter,
  StubClaudeWriterAdapter,
  ClaudeWriterAdapter,
} from "./claude-provider-adapter";
export type { WriterProviderAdapter } from "./writer-provider-adapter.interface";
export { claudeWriterAdapter } from "./claude-writer-adapter";
export { buildOptimizedWriterPayload, generateOptimizedSectionText } from "./optimized-section-generator";
export { planSectionLength } from "./length-planner";
export { resolveSectionCitations } from "./citation-resolver";
export { validateWriterJsonPayload } from "./writer-json-validator";
export { WRITER_MVP_PHASE, WRITER_MVP_MODEL, WRITER_MVP_PROVIDER } from "./writer-mvp.constants";

export type {
  WriterMvpOutput,
  WriterMvpArtifact,
  WriterMvpMetrics,
  WriterMvpRunResult,
  WriterProviderJsonPayload,
  WriterOrchestratorHandoff,
} from "../shared/types/writer-mvp.types";
