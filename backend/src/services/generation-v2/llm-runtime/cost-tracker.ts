// @ts-nocheck
import type { ProviderId } from "../shared/types/llm-runtime.types";
import { DEFAULT_COST_CAP_USD } from "./llm-runtime.constants";

let totalCostUsd = 0;

export function trackCost(usd: number): { allowed: boolean; totalUsd: number } {
  totalCostUsd += usd;
  return { allowed: totalCostUsd <= DEFAULT_COST_CAP_USD, totalUsd: totalCostUsd };
}

export function getCostTotal(): number {
  return totalCostUsd;
}

export function resetCostTracker(): void {
  totalCostUsd = 0;
}

export function estimateCost(inputTokens: number, outputTokens: number, inputPer1k: number, outputPer1k: number): number {
  return (inputTokens / 1000) * inputPer1k + (outputTokens / 1000) * outputPer1k;
}

export function costByProvider(): Record<ProviderId, number> {
  return {
    "stub-openai": 0,
    "stub-claude": 0,
    "stub-gemini": 0,
    "stub-deepseek": 0,
  };
}
