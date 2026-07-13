// @ts-nocheck
import type { ModelProfile } from "./generation-constants";
import { MODEL_COST_PER_CALL, MODEL_INPUT_TOKENS } from "./generation-constants";
import type { RetryPolicy } from "../shared/types/generation-intelligence.types";

export function estimateTaskCostUsd(profile: ModelProfile, inputTokens: number, outputTokens: number): number {
  const base = MODEL_COST_PER_CALL[profile] ?? 0.05;
  const ratio = inputTokens / (MODEL_INPUT_TOKENS[profile] ?? 12000);
  return Math.round((base * Math.max(0.5, Math.min(1.5, ratio)) + outputTokens * 0.000008) * 10000) / 10000;
}

export function estimateProjectCost(taskCosts: number[], retryPolicies: RetryPolicy[]): number {
  let total = 0;
  for (let i = 0; i < taskCosts.length; i++) {
    const policy = retryPolicies[i];
    const retries = policy?.maxRetries ?? 0;
    total += taskCosts[i]! * (1 + retries * 0.35);
  }
  return Math.round(total * 100) / 100;
}

export function fitsCostCap(totalCost: number, capUsd: number): boolean {
  return totalCost <= capUsd;
}
