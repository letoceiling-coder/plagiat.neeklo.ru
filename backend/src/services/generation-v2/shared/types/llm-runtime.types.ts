// @ts-nocheck
/** Phase 2F — LLM Runtime & Provider Platform types (stub only, no real LLM). */

export const LLM_RUNTIME_PHASE = "2F" as const;

export type ProviderId = "stub-openai" | "stub-claude" | "stub-gemini" | "stub-deepseek";

export type ModelCapability =
  | "writing"
  | "reasoning"
  | "coding"
  | "summarization"
  | "extraction"
  | "fact_checking"
  | "vision"
  | "long_context"
  | "json"
  | "streaming"
  | "tools";

export type ProviderStatus = "available" | "degraded" | "unavailable" | "stub";

export type ModelStatus = "active" | "deprecated" | "preview" | "stub";

export interface ProviderConfiguration {
  providerId: ProviderId;
  enabled: boolean;
  priority: number;
  maxRpm: number;
  maxTpm: number;
  timeoutMs: number;
  costCapUsd: number;
  stub: true;
  phase: typeof LLM_RUNTIME_PHASE;
}

export interface ModelDefinition {
  id: string;
  providerId: ProviderId;
  modelName: string;
  capabilities: ModelCapability[];
  maxContext: number;
  maxOutput: number;
  supportsStreaming: boolean;
  supportsTools: boolean;
  supportsJson: boolean;
  supportsVision: boolean;
  supportsReasoning: boolean;
  costInputPer1k: number;
  costOutputPer1k: number;
  latencyMsP50: number;
  priority: number;
  status: ModelStatus;
  phase: typeof LLM_RUNTIME_PHASE;
}

export interface CapabilityDefinition {
  id: ModelCapability;
  label: string;
  description: string;
  models: string[];
  phase: typeof LLM_RUNTIME_PHASE;
}

export interface LLMRequest {
  requestId: string;
  modelId: string;
  providerId: ProviderId;
  /** No prompt text in 2F — contract refs only. */
  promptRef: string;
  contextRefs: string[];
  maxTokens: number;
  temperature: number;
  stream: boolean;
  toolsEnabled: boolean;
  jsonMode: boolean;
  timeoutMs: number;
  metadata: {
    projectId?: string;
    taskId?: string;
    writingPackageRef?: string;
    source: "writer_input" | "generation_task" | "writing_package" | "manual";
  };
  phase: typeof LLM_RUNTIME_PHASE;
}

export interface StubTokenUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export interface StubResponse {
  requestId: string;
  providerId: ProviderId;
  modelId: string;
  ok: boolean;
  /** Always null in Phase 2F — no generated text. */
  content: null;
  jsonPayload: Record<string, unknown> | null;
  usage: StubTokenUsage;
  latencyMs: number;
  finishReason: "stub" | "stop" | "timeout" | "cancelled";
  phase: typeof LLM_RUNTIME_PHASE;
}

export interface ProviderConnectResult {
  connected: boolean;
  providerId: ProviderId;
  sessionId: string;
  stub: true;
}

export interface ProviderHealthResult {
  providerId: ProviderId;
  status: ProviderStatus;
  latencyMs: number;
  lastCheckAt: string;
  stub: true;
}

export interface ProviderEstimateResult {
  providerId: ProviderId;
  modelId: string;
  estimatedInputTokens: number;
  estimatedOutputTokens: number;
  estimatedCostUsd: number;
  estimatedLatencyMs: number;
  stub: true;
}

export interface StreamChunkStub {
  index: number;
  done: boolean;
  /** No token content in 2F. */
  delta: null;
  phase: typeof LLM_RUNTIME_PHASE;
}

export interface ToolCallStub {
  id: string;
  name: string;
  argumentsRef: string;
  resultRef: null;
  phase: typeof LLM_RUNTIME_PHASE;
}

export interface ProviderSession {
  id: string;
  providerId: ProviderId;
  connectedAt: string;
  closedAt: string | null;
  requestCount: number;
  stub: true;
  phase: typeof LLM_RUNTIME_PHASE;
}

export type ProviderEventName =
  | "ProviderConnected"
  | "ProviderDisconnected"
  | "RequestStarted"
  | "RequestCompleted"
  | "RequestFailed"
  | "FallbackTriggered"
  | "CircuitOpened"
  | "CircuitClosed"
  | "QuotaExceeded"
  | "RateLimited";

export interface ProviderEvent {
  id: string;
  at: string;
  name: ProviderEventName;
  providerId: ProviderId | null;
  meta?: Record<string, unknown>;
}

export interface ProviderMetrics {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  fallbackCount: number;
  avgLatencyMs: number;
  totalCostUsd: number;
  totalTokens: number;
  circuitOpenCount: number;
  rateLimitedCount: number;
  byProvider: Record<ProviderId, { requests: number; latencyMs: number; costUsd: number }>;
  phase: typeof LLM_RUNTIME_PHASE;
}

export interface RuntimeHealthSnapshot {
  ok: boolean;
  providers: ProviderHealthResult[];
  circuitBreakers: Array<{ providerId: ProviderId; open: boolean; failures: number }>;
  checkedAt: string;
  phase: typeof LLM_RUNTIME_PHASE;
}

export interface RuntimeOverview {
  phase: typeof LLM_RUNTIME_PHASE;
  status: "stub_only";
  llmCallsEnabled: false;
  textGenerationEnabled: false;
  providerCount: number;
  modelCount: number;
  capabilityCount: number;
}

export interface RuntimeTestResult {
  ok: boolean;
  request: LLMRequest;
  response: StubResponse;
  providerChain: ProviderId[];
  events: ProviderEvent[];
  metrics: ProviderMetrics;
  message: string;
}

export interface ProviderValidationIssue {
  code: string;
  message: string;
  severity: "error" | "warning";
}

export interface ProviderValidationReport {
  ok: boolean;
  errors: ProviderValidationIssue[];
  warnings: ProviderValidationIssue[];
  checkedAt: string;
}

export interface CapabilityMatrixRow {
  capability: ModelCapability;
  label: string;
  models: string[];
}

export interface QuotaState {
  rpmUsed: number;
  rpmLimit: number;
  tpmUsed: number;
  tpmLimit: number;
  costUsedUsd: number;
  costCapUsd: number;
}

export interface CircuitState {
  providerId: ProviderId;
  failures: number;
  open: boolean;
  openedAt: string | null;
}
