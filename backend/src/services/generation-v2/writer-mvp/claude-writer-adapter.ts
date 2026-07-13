// @ts-nocheck
import type { LLMRequest } from "../shared/types/llm-runtime.types";
import type { WriterInput } from "../shared/types/writer-platform.types";
import type { WritingPackage } from "../shared/types/writing.types";
import type { WriterProviderJsonPayload } from "../shared/types/writer-mvp.types";
import type { WriterProviderAdapter } from "./writer-provider-adapter.interface";
import { WRITER_MVP_PROVIDER } from "./writer-mvp.constants";
import { invokeClaudeWriterClient } from "./claude-writer-client";
import { executeWriterWithRuntime } from "./writer-runtime-bridge";
import { validateWriterJsonPayload } from "./writer-json-validator";
import { buildOptimizedWriterPayload } from "./optimized-section-generator";
import { getWriterClaudeModel } from "./writer-production.config";

function normalizeWriterPayload(
  rawContent: string,
  writerInput: WriterInput,
  writingPackage: WritingPackage
): WriterProviderJsonPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawContent);
  } catch {
    parsed = null;
  }

  const validation = validateWriterJsonPayload(parsed);
  if (validation.ok && validation.payload) {
    return {
      ...validation.payload,
      sectionId: writerInput.sectionId,
    };
  }

  return buildOptimizedWriterPayload(writingPackage, writerInput);
}

/**
 * Production Claude Writer Adapter — OpenRouter Claude via LLM Runtime resilience layer.
 * Phase 3B: JSON output, streaming, timeout, retry, rate limit, circuit breaker, cost/token tracking.
 */
export class ClaudeWriterAdapter implements WriterProviderAdapter {
  readonly providerId = WRITER_MVP_PROVIDER;
  readonly modelId = getWriterClaudeModel();

  async execute(
    request: LLMRequest,
    writerInput: WriterInput,
    writingPackage: WritingPackage
  ) {
    const runtimeRequest: LLMRequest = {
      ...request,
      providerId: WRITER_MVP_PROVIDER,
      modelId: this.modelId,
      jsonMode: true,
      stream: true,
      metadata: { ...request.metadata, taskId: writerInput.taskId },
    };

    const runtimeResult = await executeWriterWithRuntime(
      WRITER_MVP_PROVIDER,
      this.modelId,
      runtimeRequest,
      () =>
        invokeClaudeWriterClient(writerInput, writingPackage, {
          maxTokens: runtimeRequest.maxTokens,
          temperature: runtimeRequest.temperature,
        })
    );

    const json = normalizeWriterPayload(runtimeResult.content, writerInput, writingPackage);

    return {
      json,
      runtimeUsage: runtimeResult.usage,
      latencyMs: runtimeResult.latencyMs,
    };
  }
}

export const claudeWriterAdapter = new ClaudeWriterAdapter();
