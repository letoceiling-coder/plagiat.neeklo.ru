// @ts-nocheck
import type { ProviderId } from "../shared/types/llm-runtime.types";

export const LLM_RUNTIME_PHASE = "2F" as const;
export const DEFAULT_TIMEOUT_MS = 30_000;
export const DEFAULT_MAX_RPM = 60;
export const DEFAULT_MAX_TPM = 100_000;
export const DEFAULT_COST_CAP_USD = 10;
export const CIRCUIT_FAILURE_THRESHOLD = 3;
export const CIRCUIT_RESET_MS = 60_000;
export const STUB_LATENCY_MS = 25;
export const STUB_EXECUTE_DELAY_MS = 20;

export const PROVIDER_IDS: ProviderId[] = ["stub-openai", "stub-claude", "stub-gemini", "stub-deepseek"];

export const PROVIDER_PRIORITY: Record<ProviderId, number> = {
  "stub-claude": 1,
  "stub-openai": 2,
  "stub-gemini": 3,
  "stub-deepseek": 4,
};
