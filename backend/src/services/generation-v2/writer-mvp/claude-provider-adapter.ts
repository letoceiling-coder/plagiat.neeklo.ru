// @ts-nocheck
import type { LLMRequest } from "../shared/types/llm-runtime.types";
import type { WriterInput } from "../shared/types/writer-platform.types";
import type { WritingPackage } from "../shared/types/writing.types";
import type { WriterProviderJsonPayload } from "../shared/types/writer-mvp.types";
import { providerRegistry } from "../llm-runtime/provider-registry";
import { WRITER_MVP_MODEL, WRITER_MVP_PROVIDER } from "./writer-mvp.constants";
import {
  generateStubSectionText,
  pickCitationsUsed,
  pickClaimsCovered,
} from "./stub-section-generator";
import { getWriterAdapterMode } from "./writer-production.config";
import { ClaudeWriterAdapter } from "./claude-writer-adapter";
import type { WriterProviderAdapter } from "./writer-provider-adapter.interface";

export type { WriterProviderAdapter } from "./writer-provider-adapter.interface";

/**
 * Phase 3A stub adapter — retained for WRITER_ADAPTER_MODE=stub and tests.
 */
export class StubClaudeWriterAdapter implements WriterProviderAdapter {
  readonly providerId = WRITER_MVP_PROVIDER;
  readonly modelId = WRITER_MVP_MODEL;

  async execute(
    request: LLMRequest,
    writerInput: WriterInput,
    writingPackage: WritingPackage
  ) {
    const provider = providerRegistry.get(WRITER_MVP_PROVIDER);
    if (!provider) throw new Error("stub-claude provider not registered in LLM Runtime");

    const runtimeRequest: LLMRequest = {
      ...request,
      providerId: WRITER_MVP_PROVIDER,
      modelId: WRITER_MVP_MODEL,
      jsonMode: true,
      metadata: { ...request.metadata, taskId: writerInput.taskId },
    };

    const started = Date.now();
    const stubResponse = await provider.execute(runtimeRequest);
    const latencyMs = Date.now() - started;

    const sectionId = writerInput.sectionId;
    const generatedText = generateStubSectionText(writingPackage, writerInput);

    const json: WriterProviderJsonPayload = {
      generatedText,
      sectionId,
      citationsUsed: pickCitationsUsed(writingPackage),
      claimsCovered: pickClaimsCovered(writingPackage),
    };

    return {
      json,
      runtimeUsage: {
        inputTokens: stubResponse.usage.inputTokens,
        outputTokens: Math.ceil(generatedText.length / 4),
        totalTokens: stubResponse.usage.inputTokens + Math.ceil(generatedText.length / 4),
      },
      latencyMs: latencyMs || stubResponse.latencyMs,
    };
  }
}

function createWriterProviderAdapter(): WriterProviderAdapter {
  if (getWriterAdapterMode() === "stub") {
    return new StubClaudeWriterAdapter();
  }
  return new ClaudeWriterAdapter();
}

/** Active adapter — Writer Engine imports this symbol (stub vs production is transparent). */
export const stubClaudeWriterAdapter = createWriterProviderAdapter();

export { ClaudeWriterAdapter } from "./claude-writer-adapter";
