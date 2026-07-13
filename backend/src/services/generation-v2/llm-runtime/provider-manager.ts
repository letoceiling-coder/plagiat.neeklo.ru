// @ts-nocheck
import type { LLMRequest, RuntimeTestResult, RuntimeOverview } from "../shared/types/llm-runtime.types";
import type { ProviderId } from "../shared/types/llm-runtime.types";
import { checkRateLimit } from "./rate-limiter";
import { checkQuota } from "./quota-manager";
import { resolveProviderWithFallback } from "./fallback-manager";
import { withTimeout } from "./timeout-manager";
import { recordSuccess, recordFailure, isCircuitOpen } from "./circuit-breaker";
import { parseStubResponse } from "./response-parser";
import { buildLLMRequest } from "./request-builder";
import { emitProviderEvent, listProviderEvents } from "./provider-events";
import { recordRequestMetric, recordFallback, getProviderMetrics, recordRateLimited } from "./provider-metrics";
import { trackUsage } from "./usage-tracker";
import { trackCost, estimateCost } from "./cost-tracker";
import { createProviderSession, incrementSessionRequests, closeProviderSession } from "./provider-session";
import { modelRegistry } from "./model-registry";
import { capabilityRegistry } from "./capability-registry";
import { providerRegistry, listProviderSummaries } from "./provider-registry";
import { LLM_RUNTIME_PHASE } from "./llm-runtime.constants";

export class ProviderManager {
  async connect(providerId: ProviderId) {
    const provider = providerRegistry.get(providerId);
    if (!provider) throw new Error(`Provider not found: ${providerId}`);
    const session = createProviderSession(providerId);
    const result = await provider.connect();
    emitProviderEvent("ProviderConnected", providerId, { sessionId: session.id });
    return { ...result, platformSessionId: session.id };
  }

  async executeRequest(request: LLMRequest): Promise<RuntimeTestResult> {
    const rate = checkRateLimit(request.providerId);
    if (!rate.allowed) {
      recordRateLimited();
      emitProviderEvent("RateLimited", request.providerId);
      throw new Error(`Rate limited, retry after ${rate.retryAfterMs}ms`);
    }

    const quota = checkQuota(request.providerId, 0.002);
    if (!quota.ok) {
      emitProviderEvent("QuotaExceeded", request.providerId);
      throw new Error("Quota exceeded");
    }

    emitProviderEvent("RequestStarted", request.providerId, { requestId: request.requestId });

    let { provider, chain } = resolveProviderWithFallback(request.providerId);
    if (chain[0] !== request.providerId) {
      recordFallback();
      emitProviderEvent("FallbackTriggered", request.providerId, { fallback: chain[0] });
    }

    if (isCircuitOpen(provider.id)) {
      const fb = resolveProviderWithFallback(provider.id);
      provider = fb.provider;
      chain = fb.chain;
      recordFallback();
    }

    const session = createProviderSession(provider.id);
    incrementSessionRequests(session.id);

    let response;
    try {
      response = await withTimeout(() => provider.execute({ ...request, providerId: provider.id }), request.timeoutMs);
      recordSuccess(provider.id);
      emitProviderEvent("RequestCompleted", provider.id, { requestId: request.requestId });
    } catch (e) {
      recordFailure(provider.id);
      emitProviderEvent("RequestFailed", provider.id, { error: String(e) });
      throw e;
    } finally {
      closeProviderSession(session.id);
      emitProviderEvent("ProviderDisconnected", provider.id);
    }

    const parsed = parseStubResponse(response);
    const model = modelRegistry.get(request.modelId);
    const costUsd = model
      ? estimateCost(response.usage.inputTokens, response.usage.outputTokens, model.costInputPer1k, model.costOutputPer1k)
      : 0.002;
    trackCost(costUsd);
    trackUsage(provider.id, response.usage);
    recordRequestMetric(provider.id, parsed.ok, response.latencyMs, costUsd, response.usage.totalTokens);

    return {
      ok: parsed.ok,
      request,
      response,
      providerChain: chain,
      events: listProviderEvents(20),
      metrics: getProviderMetrics(),
      message: "Stub execute complete — no text generated (Phase 2F)",
    };
  }

  async close(providerId: ProviderId) {
    const provider = providerRegistry.get(providerId);
    if (!provider) throw new Error(`Provider not found: ${providerId}`);
    return provider.close();
  }
}

export const providerManager = new ProviderManager();

export function getRuntimeOverview(): RuntimeOverview {
  return {
    phase: LLM_RUNTIME_PHASE,
    status: "stub_only",
    llmCallsEnabled: false,
    textGenerationEnabled: false,
    providerCount: providerRegistry.list().length,
    modelCount: modelRegistry.list().length,
    capabilityCount: capabilityRegistry.list().length,
  };
}

export async function runRuntimeStubTest(params?: { modelId?: string }): Promise<RuntimeTestResult> {
  const request = buildLLMRequest({ modelId: params?.modelId ?? "stub-claude/sonnet" });
  return providerManager.executeRequest(request);
}

export {
  listProviderSummaries,
  buildLLMRequest,
};
