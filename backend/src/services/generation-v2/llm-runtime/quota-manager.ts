// @ts-nocheck
import type { ProviderId, QuotaState } from "../shared/types/llm-runtime.types";
import { getQuotaState } from "./rate-limiter";
import { DEFAULT_COST_CAP_USD } from "./llm-runtime.constants";

export function checkQuota(providerId: ProviderId, additionalCostUsd = 0): { ok: boolean; state: QuotaState } {
  const state = getQuotaState(providerId);
  const ok = state.rpmUsed < state.rpmLimit && state.costUsedUsd + additionalCostUsd <= DEFAULT_COST_CAP_USD;
  return { ok, state };
}

export function quotaManagerStatus(): { globalCostCapUsd: number; providers: Record<ProviderId, QuotaState> } {
  const ids: ProviderId[] = ["stub-openai", "stub-claude", "stub-gemini", "stub-deepseek"];
  const providers = {} as Record<ProviderId, QuotaState>;
  for (const id of ids) providers[id] = getQuotaState(id);
  return { globalCostCapUsd: DEFAULT_COST_CAP_USD, providers };
}
