// @ts-nocheck
import type { RetryPolicy } from "../shared/types/generation-intelligence.types";
import { DEFAULT_RETRY_POLICY } from "./generation-constants";

export function buildRetryPolicy(overrides?: Partial<RetryPolicy>): RetryPolicy {
  return {
    maxRetries: overrides?.maxRetries ?? DEFAULT_RETRY_POLICY.maxRetries,
    backoffMs: overrides?.backoffMs ?? DEFAULT_RETRY_POLICY.backoffMs,
    retryOn: overrides?.retryOn ?? ([...DEFAULT_RETRY_POLICY.retryOn] as RetryPolicy["retryOn"]),
  };
}

export function estimateRetryOverheadMs(policy: RetryPolicy): number {
  return policy.maxRetries * (policy.backoffMs + 8000);
}
