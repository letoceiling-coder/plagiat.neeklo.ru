// @ts-nocheck
import type { ProviderId } from "../shared/types/llm-runtime.types";
import { isCircuitOpen } from "./circuit-breaker";
import { providerFactory } from "./provider-factory";
import type { LLMProvider } from "./provider-interface";

export function selectAvailableProviders(): ProviderId[] {
  return providerFactory
    .createByPriority()
    .map((p) => p.id)
    .filter((id) => !isCircuitOpen(id));
}

export function getFallbackChain(exclude?: ProviderId): ProviderId[] {
  return selectAvailableProviders().filter((id) => id !== exclude);
}

export function resolveProviderWithFallback(preferred: ProviderId): { provider: LLMProvider; chain: ProviderId[] } {
  const chain = [preferred, ...getFallbackChain(preferred)].filter(
    (id, i, arr) => arr.indexOf(id) === i && !isCircuitOpen(id)
  );
  if (!chain.length) throw new Error("No available stub providers");
  return { provider: providerFactory.create(chain[0]), chain };
}
