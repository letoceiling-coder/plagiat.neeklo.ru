// @ts-nocheck
import type { CapabilityDefinition, CapabilityMatrixRow, ModelCapability } from "../shared/types/llm-runtime.types";
import { LLM_RUNTIME_PHASE } from "./llm-runtime.constants";
import { modelRegistry } from "./model-registry";

const CAPABILITY_META: Record<ModelCapability, { label: string; description: string }> = {
  writing: { label: "Writing", description: "Long-form academic writing" },
  reasoning: { label: "Reasoning", description: "Multi-step logical reasoning" },
  coding: { label: "Coding", description: "Code generation and analysis" },
  summarization: { label: "Summarization", description: "Text summarization" },
  extraction: { label: "Extraction", description: "Structured data extraction" },
  fact_checking: { label: "Fact Checking", description: "Claim verification" },
  vision: { label: "Vision", description: "Image understanding" },
  long_context: { label: "Long Context", description: "Extended context windows" },
  json: { label: "JSON", description: "Structured JSON output" },
  streaming: { label: "Streaming", description: "Token streaming" },
  tools: { label: "Tools", description: "Function / tool calling" },
};

class CapabilityRegistry {
  list(): CapabilityDefinition[] {
    return (Object.keys(CAPABILITY_META) as ModelCapability[]).map((id) => ({
      id,
      label: CAPABILITY_META[id].label,
      description: CAPABILITY_META[id].description,
      models: modelRegistry.byCapability(id).map((m) => m.id),
      phase: LLM_RUNTIME_PHASE,
    }));
  }

  matrix(): CapabilityMatrixRow[] {
    return this.list().map((c) => ({
      capability: c.id,
      label: c.label,
      models: c.models,
    }));
  }
}

export const capabilityRegistry = new CapabilityRegistry();
