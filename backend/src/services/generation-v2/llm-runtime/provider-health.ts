// @ts-nocheck
import type { ProviderHealthResult, RuntimeHealthSnapshot } from "../shared/types/llm-runtime.types";
import { LLM_RUNTIME_PHASE } from "./llm-runtime.constants";
import { providerRegistry } from "./provider-registry";
import { getCircuitStates } from "./circuit-breaker";

export async function checkProviderHealth(providerId: ProviderHealthResult["providerId"]): Promise<ProviderHealthResult> {
  const provider = providerRegistry.get(providerId);
  if (!provider) {
    return {
      providerId,
      status: "unavailable",
      latencyMs: 0,
      lastCheckAt: new Date().toISOString(),
      stub: true,
    };
  }
  return provider.health();
}

export async function getRuntimeHealthSnapshot(): Promise<RuntimeHealthSnapshot> {
  const providers = await Promise.all(providerRegistry.listIds().map((id) => checkProviderHealth(id)));
  const circuits = getCircuitStates().map((c) => ({
    providerId: c.providerId,
    open: c.open,
    failures: c.failures,
  }));
  return {
    ok: providers.every((p) => p.status === "stub" || p.status === "available"),
    providers,
    circuitBreakers: circuits,
    checkedAt: new Date().toISOString(),
    phase: LLM_RUNTIME_PHASE,
  };
}
