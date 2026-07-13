// @ts-nocheck
import type { ProviderId, StubTokenUsage } from "../shared/types/llm-runtime.types";

const usage = new Map<ProviderId, StubTokenUsage & { requests: number }>();

export function trackUsage(providerId: ProviderId, tokens: StubTokenUsage): void {
  const prev = usage.get(providerId) ?? { inputTokens: 0, outputTokens: 0, totalTokens: 0, requests: 0 };
  usage.set(providerId, {
    inputTokens: prev.inputTokens + tokens.inputTokens,
    outputTokens: prev.outputTokens + tokens.outputTokens,
    totalTokens: prev.totalTokens + tokens.totalTokens,
    requests: prev.requests + 1,
  });
}

export function getUsageSnapshot(): Record<ProviderId, StubTokenUsage & { requests: number }> {
  const out = {} as Record<ProviderId, StubTokenUsage & { requests: number }>;
  for (const id of ["stub-openai", "stub-claude", "stub-gemini", "stub-deepseek"] as ProviderId[]) {
    out[id] = usage.get(id) ?? { inputTokens: 0, outputTokens: 0, totalTokens: 0, requests: 0 };
  }
  return out;
}

export function resetUsageTracker(): void {
  usage.clear();
}
