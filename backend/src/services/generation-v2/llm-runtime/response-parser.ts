// @ts-nocheck
import type { StubResponse } from "../shared/types/llm-runtime.types";

export interface ParsedLLMResponse {
  ok: boolean;
  requestId: string;
  providerId: string;
  modelId: string;
  content: null;
  structured: Record<string, unknown> | null;
  usage: StubResponse["usage"];
  latencyMs: number;
  finishReason: string;
  validationOk: boolean;
}

/** Parses stub responses; ready for future JSON Schema validation. */
export function parseStubResponse(raw: StubResponse): ParsedLLMResponse {
  const validationOk = raw.ok && raw.content === null && raw.finishReason === "stub";
  return {
    ok: raw.ok,
    requestId: raw.requestId,
    providerId: raw.providerId,
    modelId: raw.modelId,
    content: null,
    structured: raw.jsonPayload,
    usage: raw.usage,
    latencyMs: raw.latencyMs,
    finishReason: raw.finishReason,
    validationOk,
  };
}

export function parseJsonSchemaResponse(raw: StubResponse, _schemaId: string): ParsedLLMResponse {
  return parseStubResponse(raw);
}
