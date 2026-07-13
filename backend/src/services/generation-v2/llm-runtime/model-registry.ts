// @ts-nocheck
import type { ModelDefinition, ModelCapability } from "../shared/types/llm-runtime.types";
import { LLM_RUNTIME_PHASE } from "./llm-runtime.constants";

export const MODEL_CATALOG: ModelDefinition[] = [
  {
    id: "stub-claude/sonnet",
    providerId: "stub-claude",
    modelName: "claude-sonnet-stub",
    capabilities: ["writing", "reasoning", "long_context", "json", "streaming"],
    maxContext: 200_000,
    maxOutput: 8192,
    supportsStreaming: true,
    supportsTools: true,
    supportsJson: true,
    supportsVision: false,
    supportsReasoning: true,
    costInputPer1k: 0.003,
    costOutputPer1k: 0.015,
    latencyMsP50: 800,
    priority: 1,
    status: "stub",
    phase: LLM_RUNTIME_PHASE,
  },
  {
    id: "stub-openai/gpt",
    providerId: "stub-openai",
    modelName: "gpt-stub",
    capabilities: ["writing", "reasoning", "coding", "json", "streaming", "tools"],
    maxContext: 128_000,
    maxOutput: 4096,
    supportsStreaming: true,
    supportsTools: true,
    supportsJson: true,
    supportsVision: true,
    supportsReasoning: true,
    costInputPer1k: 0.005,
    costOutputPer1k: 0.015,
    latencyMsP50: 600,
    priority: 2,
    status: "stub",
    phase: LLM_RUNTIME_PHASE,
  },
  {
    id: "stub-gemini/pro",
    providerId: "stub-gemini",
    modelName: "gemini-pro-stub",
    capabilities: ["writing", "summarization", "vision", "long_context", "streaming"],
    maxContext: 1_000_000,
    maxOutput: 8192,
    supportsStreaming: true,
    supportsTools: true,
    supportsJson: true,
    supportsVision: true,
    supportsReasoning: false,
    costInputPer1k: 0.001,
    costOutputPer1k: 0.004,
    latencyMsP50: 500,
    priority: 3,
    status: "stub",
    phase: LLM_RUNTIME_PHASE,
  },
  {
    id: "stub-deepseek/chat",
    providerId: "stub-deepseek",
    modelName: "deepseek-chat-stub",
    capabilities: ["writing", "coding", "reasoning", "json"],
    maxContext: 64_000,
    maxOutput: 4096,
    supportsStreaming: true,
    supportsTools: false,
    supportsJson: true,
    supportsVision: false,
    supportsReasoning: true,
    costInputPer1k: 0.0005,
    costOutputPer1k: 0.001,
    latencyMsP50: 400,
    priority: 4,
    status: "stub",
    phase: LLM_RUNTIME_PHASE,
  },
];

class ModelRegistry {
  private models = new Map<string, ModelDefinition>();

  constructor() {
    for (const m of MODEL_CATALOG) this.models.set(m.id, m);
  }

  get(id: string): ModelDefinition | undefined {
    return this.models.get(id);
  }

  list(): ModelDefinition[] {
    return [...this.models.values()];
  }

  byProvider(providerId: ModelDefinition["providerId"]): ModelDefinition[] {
    return this.list().filter((m) => m.providerId === providerId);
  }

  byCapability(cap: ModelCapability): ModelDefinition[] {
    return this.list().filter((m) => m.capabilities.includes(cap));
  }
}

export const modelRegistry = new ModelRegistry();
export { MODEL_CATALOG as modelCatalog };
