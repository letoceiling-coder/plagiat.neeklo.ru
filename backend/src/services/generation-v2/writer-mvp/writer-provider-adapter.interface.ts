// @ts-nocheck
import type { LLMRequest } from "../shared/types/llm-runtime.types";
import type { WriterInput } from "../shared/types/writer-platform.types";
import type { WritingPackage } from "../shared/types/writing.types";
import type { WriterProviderJsonPayload } from "../shared/types/writer-mvp.types";
import { WRITER_MVP_PROVIDER } from "./writer-mvp.constants";

/**
 * Provider Adapter contract — Writer Engine depends on this interface only.
 * Swap StubClaudeWriterAdapter ↔ ClaudeWriterAdapter without changing Writer Engine.
 */
export interface WriterProviderAdapter {
  readonly providerId: typeof WRITER_MVP_PROVIDER;
  readonly modelId: string;
  execute(
    request: LLMRequest,
    writerInput: WriterInput,
    writingPackage: WritingPackage
  ): Promise<{
    json: WriterProviderJsonPayload;
    runtimeUsage: { inputTokens: number; outputTokens: number; totalTokens: number };
    latencyMs: number;
  }>;
}
