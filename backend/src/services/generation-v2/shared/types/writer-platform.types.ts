// @ts-nocheck
/** Phase 2E — Writer Platform architecture types (no LLM, no text generation). */

export const WRITER_PLATFORM_PHASE = "2E" as const;

export type WriterState =
  | "Idle"
  | "Preparing"
  | "Running"
  | "Review"
  | "Revision"
  | "Validation"
  | "Approved"
  | "Rejected"
  | "Retry"
  | "Failed"
  | "Cancelled";

export type WriterEventName =
  | "WriterStarted"
  | "WriterCompleted"
  | "WriterFailed"
  | "ReviewStarted"
  | "ReviewCompleted"
  | "ValidationStarted"
  | "ValidationCompleted"
  | "QualityPassed"
  | "QualityFailed"
  | "RetryRequested"
  | "RetryFinished";

export type AgentId =
  | "writer"
  | "reviewer"
  | "fact_checker"
  | "citation_validator"
  | "consistency_checker"
  | "academic_style_checker"
  | "terminology_checker"
  | "humanizer"
  | "quality_gate";

export type ArtifactKind =
  | "writer_draft"
  | "reviewer_report"
  | "fact_report"
  | "citation_report"
  | "consistency_report"
  | "academic_report"
  | "terminology_report"
  | "humanizer_report"
  | "quality_report";

export interface SchemaField {
  name: string;
  type: string;
  required: boolean;
  description: string;
}

export interface AgentSchemaDefinition {
  agentId: AgentId;
  inputSchema: SchemaField[];
  outputSchema: SchemaField[];
  phase: typeof WRITER_PLATFORM_PHASE;
}

export interface AgentRetryPolicy {
  maxRetries: number;
  backoffMs: number;
  retryOn: string[];
}

export interface AgentCostPolicy {
  maxCostUsd: number;
  estimatedCostUsd: number;
  tokenBudgetCap: number;
  billable: boolean;
}

export interface AgentValidationRule {
  code: string;
  message: string;
  severity: "error" | "warning";
}

export interface AgentContract {
  agentId: AgentId;
  label: string;
  role: string;
  inputSchema: AgentSchemaDefinition["inputSchema"];
  outputSchema: AgentSchemaDefinition["outputSchema"];
  events: string[];
  metrics: string[];
  retryPolicy: AgentRetryPolicy;
  costPolicy: AgentCostPolicy;
  validationRules: AgentValidationRule[];
  artifactKind: ArtifactKind;
  phase: typeof WRITER_PLATFORM_PHASE;
}

export interface WriterInput {
  taskId: string;
  projectId: string;
  sectionId: string;
  chapterNum: number;
  writingPackageRef: string;
  generationTaskRef: string;
  targetModelSlot: string;
  promptVersion: string;
  tokenBudgetCap: number;
  expectedLengthWords: number;
  phase: typeof WRITER_PLATFORM_PHASE;
}

export interface WriterOutput {
  taskId: string;
  sessionId: string;
  artifactId: string;
  status: WriterState;
  /** Stub only — no generated text in Phase 2E. */
  contentRef: null;
  wordCount: number;
  qualityScore: number;
  phase: typeof WRITER_PLATFORM_PHASE;
}

export interface WriterContext {
  projectId: string;
  taskId: string;
  sessionId: string;
  topic: string;
  sectionTitle: string;
  chapterNum: number;
  writingPackageRef: string;
  evidencePackRefs: string[];
  knowledgeRefs: string[];
  phase: typeof WRITER_PLATFORM_PHASE;
}

export interface WriterMetadata {
  sessionId: string;
  agentChainVersion: string;
  promptVersion: string;
  modelSlot: string;
  startedAt: string | null;
  finishedAt: string | null;
  phase: typeof WRITER_PLATFORM_PHASE;
}

export interface WriterStatistics {
  agentsRun: number;
  agentsPassed: number;
  agentsFailed: number;
  retryCount: number;
  revisionCount: number;
  totalDurationMs: number;
  phase: typeof WRITER_PLATFORM_PHASE;
}

export interface WriterQuality {
  overallScore: number;
  reviewerScore: number;
  factScore: number;
  citationScore: number;
  consistencyScore: number;
  academicScore: number;
  terminologyScore: number;
  humanizerScore: number;
  qualityGatePassed: boolean;
  phase: typeof WRITER_PLATFORM_PHASE;
}

export interface WriterCost {
  estimatedUsd: number;
  actualUsd: null;
  byAgent: Record<AgentId, number>;
  capUsd: number;
  phase: typeof WRITER_PLATFORM_PHASE;
}

export interface WriterLogEntry {
  id: string;
  at: string;
  level: "info" | "warn" | "error";
  agentId: AgentId | "platform";
  message: string;
  event?: WriterEventName;
}

export interface WriterEventRecord {
  id: string;
  at: string;
  name: WriterEventName;
  sessionId: string;
  agentId: AgentId | null;
  meta?: Record<string, unknown>;
}

export interface WriterArtifact {
  id: string;
  kind: ArtifactKind;
  agentId: AgentId;
  sessionId: string;
  taskId: string;
  /** Stub payload — structured report shell, no text body. */
  payload: Record<string, unknown>;
  createdAt: string;
  phase: typeof WRITER_PLATFORM_PHASE;
}

export interface AgentExecutionStub {
  agentId: AgentId;
  state: "pending" | "running" | "passed" | "failed" | "skipped";
  startedAt: string | null;
  finishedAt: string | null;
  artifactId: string | null;
  metrics: Record<string, number>;
  validationOk: boolean;
}

export interface WriterExecution {
  sessionId: string;
  taskId: string;
  projectId: string;
  state: WriterState;
  currentAgent: AgentId | null;
  agents: AgentExecutionStub[];
  artifacts: WriterArtifact[];
  events: WriterEventRecord[];
  logs: WriterLogEntry[];
  quality: WriterQuality | null;
  cost: WriterCost;
  statistics: WriterStatistics;
  metadata: WriterMetadata;
  phase: typeof WRITER_PLATFORM_PHASE;
}

export interface WriterSession {
  id: string;
  projectId: string;
  taskId: string;
  state: WriterState;
  execution: WriterExecution | null;
  createdAt: string;
  updatedAt: string;
  phase: typeof WRITER_PLATFORM_PHASE;
}

export interface PromptInput {
  templateId: string;
  variables: PromptVariables;
  metadata: PromptMetadata;
  phase: typeof WRITER_PLATFORM_PHASE;
}

export interface PromptVariables {
  sectionTitle: string;
  chapterNum: number;
  topic: string;
  [key: string]: string | number | boolean;
}

export interface PromptMetadata {
  version: string;
  policy: PromptPolicy;
  outputSchemaRef: string;
}

export interface PromptPolicy {
  maxTokens: number;
  temperature: number;
  allowTools: boolean;
  safetyLevel: "strict" | "standard";
}

export interface PromptVersion {
  id: string;
  semver: string;
  agentId: AgentId;
  deprecated: boolean;
}

export interface PromptOutputSchema {
  schemaId: string;
  fields: SchemaField[];
}

export interface WriterModelProviderContract {
  providerId: string;
  slot: "writer" | "reviewer" | "fact" | "editor" | "humanizer";
  interface: string;
  implemented: false;
  phase: typeof WRITER_PLATFORM_PHASE;
}

export interface QualityFeedbackLoopSpec {
  maxRevisionCycles: number;
  steps: Array<{ from: AgentId | "quality"; to: AgentId | "approved"; on: "pass" | "fail" }>;
  phase: typeof WRITER_PLATFORM_PHASE;
}

export interface MultiAgentChainSpec {
  version: string;
  agents: AgentId[];
  phase: typeof WRITER_PLATFORM_PHASE;
}

export interface WriterPlatformOverview {
  phase: typeof WRITER_PLATFORM_PHASE;
  status: "architecture_only";
  chain: MultiAgentChainSpec;
  qualityLoop: QualityFeedbackLoopSpec;
  agentCount: number;
  llmEnabled: false;
  textGenerationEnabled: false;
}

export interface WriterPlatformRunResult {
  ok: boolean;
  session: WriterSession;
  execution: WriterExecution;
  message: string;
}

export interface WriterValidationReport {
  ok: boolean;
  errors: AgentValidationRule[];
  warnings: AgentValidationRule[];
  checkedAt: string;
}

export interface WriterPlatformMetrics {
  sessionsTotal: number;
  agentsRegistered: number;
  contractsRegistered: number;
  avgStubDurationMs: number;
  qualityPassRate: number;
  retryRate: number;
  estimatedCostUsd: number;
  phase: typeof WRITER_PLATFORM_PHASE;
}

export interface WriterContractBundle {
  writer: {
    input: SchemaField[];
    output: SchemaField[];
    context: SchemaField[];
    metadata: SchemaField[];
    execution: SchemaField[];
    statistics: SchemaField[];
    quality: SchemaField[];
    cost: SchemaField[];
    log: SchemaField[];
    events: WriterEventName[];
  };
  agents: AgentContract[];
  prompt: {
    input: SchemaField[];
    variables: SchemaField[];
    metadata: SchemaField[];
    version: SchemaField[];
    policy: SchemaField[];
    outputSchema: SchemaField[];
  };
  models: WriterModelProviderContract[];
  phase: typeof WRITER_PLATFORM_PHASE;
}

export interface WriterStateMachineDefinition {
  states: WriterState[];
  transitions: Array<{ from: WriterState; to: WriterState; event?: WriterEventName }>;
  initial: WriterState;
  terminal: WriterState[];
  phase: typeof WRITER_PLATFORM_PHASE;
}
