// @ts-nocheck
import type {
  ProviderConnectResult,
  ProviderEstimateResult,
  ProviderHealthResult,
  ProviderId,
  StubResponse,
  StreamChunkStub,
  LLMRequest,
} from "../shared/types/llm-runtime.types";
import { STUB_EXECUTE_DELAY_MS, STUB_LATENCY_MS } from "./llm-runtime.constants";

/** Universal provider interface — Phase 2F stub implementations only. */
export interface LLMProvider {
  readonly id: ProviderId;
  readonly label: string;
  connect(): Promise<ProviderConnectResult>;
  health(): Promise<ProviderHealthResult>;
  estimate(request: LLMRequest): Promise<ProviderEstimateResult>;
  execute(request: LLMRequest): Promise<StubResponse>;
  cancel(requestId: string): Promise<{ cancelled: boolean; requestId: string }>;
  stream(request: LLMRequest): AsyncGenerator<StreamChunkStub, StubResponse>;
  close(): Promise<{ closed: boolean; providerId: ProviderId }>;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export abstract class StubLLMProviderBase implements LLMProvider {
  abstract readonly id: ProviderId;
  abstract readonly label: string;

  async connect(): Promise<ProviderConnectResult> {
    return {
      connected: true,
      providerId: this.id,
      sessionId: `sess-${this.id}-${Date.now()}`,
      stub: true,
    };
  }

  async health(): Promise<ProviderHealthResult> {
    return {
      providerId: this.id,
      status: "stub",
      latencyMs: STUB_LATENCY_MS,
      lastCheckAt: new Date().toISOString(),
      stub: true,
    };
  }

  async estimate(request: LLMRequest): Promise<ProviderEstimateResult> {
    return {
      providerId: this.id,
      modelId: request.modelId,
      estimatedInputTokens: 512,
      estimatedOutputTokens: 256,
      estimatedCostUsd: 0.002,
      estimatedLatencyMs: STUB_LATENCY_MS,
      stub: true,
    };
  }

  async execute(request: LLMRequest): Promise<StubResponse> {
    const started = Date.now();
    await sleep(STUB_EXECUTE_DELAY_MS);
    return {
      requestId: request.requestId,
      providerId: this.id,
      modelId: request.modelId,
      ok: true,
      content: null,
      jsonPayload: { stub: true, provider: this.id },
      usage: { inputTokens: 512, outputTokens: 0, totalTokens: 512 },
      latencyMs: Date.now() - started,
      finishReason: "stub",
      phase: "2F",
    };
  }

  async cancel(requestId: string): Promise<{ cancelled: boolean; requestId: string }> {
    return { cancelled: true, requestId };
  }

  async *stream(request: LLMRequest): AsyncGenerator<StreamChunkStub, StubResponse> {
    yield { index: 0, done: false, delta: null, phase: "2F" };
    yield { index: 1, done: true, delta: null, phase: "2F" };
    return this.execute(request);
  }

  async close(): Promise<{ closed: boolean; providerId: ProviderId }> {
    return { closed: true, providerId: this.id };
  }
}
