// @ts-nocheck
import type { ProviderId, QuotaState } from "../shared/types/llm-runtime.types";
import { DEFAULT_COST_CAP_USD, DEFAULT_MAX_RPM, DEFAULT_MAX_TPM } from "./llm-runtime.constants";

const rpmCounters = new Map<ProviderId, { count: number; resetAt: number }>();

export function checkRateLimit(providerId: ProviderId): { allowed: boolean; retryAfterMs: number } {
  const now = Date.now();
  let entry = rpmCounters.get(providerId);
  if (!entry || now > entry.resetAt) {
    entry = { count: 0, resetAt: now + 60_000 };
    rpmCounters.set(providerId, entry);
  }
  if (entry.count >= DEFAULT_MAX_RPM) {
    return { allowed: false, retryAfterMs: entry.resetAt - now };
  }
  entry.count += 1;
  return { allowed: true, retryAfterMs: 0 };
}

export function getQuotaState(providerId: ProviderId): QuotaState {
  const entry = rpmCounters.get(providerId);
  return {
    rpmUsed: entry?.count ?? 0,
    rpmLimit: DEFAULT_MAX_RPM,
    tpmUsed: 0,
    tpmLimit: DEFAULT_MAX_TPM,
    costUsedUsd: 0,
    costCapUsd: DEFAULT_COST_CAP_USD,
  };
}
