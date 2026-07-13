// @ts-nocheck
import type { ProviderMetrics, ProviderId } from "../shared/types/llm-runtime.types";
import { LLM_RUNTIME_PHASE } from "./llm-runtime.constants";

const metricsState: ProviderMetrics = {
  totalRequests: 0,
  successfulRequests: 0,
  failedRequests: 0,
  fallbackCount: 0,
  avgLatencyMs: 0,
  totalCostUsd: 0,
  totalTokens: 0,
  circuitOpenCount: 0,
  rateLimitedCount: 0,
  byProvider: {
    "stub-openai": { requests: 0, latencyMs: 0, costUsd: 0 },
    "stub-claude": { requests: 0, latencyMs: 0, costUsd: 0 },
    "stub-gemini": { requests: 0, latencyMs: 0, costUsd: 0 },
    "stub-deepseek": { requests: 0, latencyMs: 0, costUsd: 0 },
  },
  phase: LLM_RUNTIME_PHASE,
};

export function recordRequestMetric(
  providerId: ProviderId,
  ok: boolean,
  latencyMs: number,
  costUsd: number,
  tokens: number
): ProviderMetrics {
  metricsState.totalRequests += 1;
  if (ok) metricsState.successfulRequests += 1;
  else metricsState.failedRequests += 1;
  metricsState.totalCostUsd += costUsd;
  metricsState.totalTokens += tokens;
  metricsState.avgLatencyMs = Math.round(
    (metricsState.avgLatencyMs * (metricsState.totalRequests - 1) + latencyMs) / metricsState.totalRequests
  );
  const bp = metricsState.byProvider[providerId];
  bp.requests += 1;
  bp.latencyMs += latencyMs;
  bp.costUsd += costUsd;
  return getProviderMetrics();
}

export function recordFallback(): void {
  metricsState.fallbackCount += 1;
}

export function recordRateLimited(): void {
  metricsState.rateLimitedCount += 1;
}

export function getProviderMetrics(): ProviderMetrics {
  return { ...metricsState, byProvider: { ...metricsState.byProvider } };
}

export function resetProviderMetrics(): void {
  metricsState.totalRequests = 0;
  metricsState.successfulRequests = 0;
  metricsState.failedRequests = 0;
  metricsState.fallbackCount = 0;
  metricsState.avgLatencyMs = 0;
  metricsState.totalCostUsd = 0;
  metricsState.totalTokens = 0;
  metricsState.rateLimitedCount = 0;
}
