// @ts-nocheck
import type { ModelDefinition, ProviderConfiguration, ProviderId } from "../shared/types/llm-runtime.types";
import type { LLMProvider } from "./provider-interface";
import { stubProviders } from "./providers/stub-providers";
import {
  DEFAULT_COST_CAP_USD,
  DEFAULT_MAX_RPM,
  DEFAULT_MAX_TPM,
  DEFAULT_TIMEOUT_MS,
  LLM_RUNTIME_PHASE,
  PROVIDER_IDS,
  PROVIDER_PRIORITY,
} from "./llm-runtime.constants";

class ProviderRegistry {
  private providers = new Map<ProviderId, LLMProvider>();

  constructor() {
    for (const p of Object.values(stubProviders)) {
      this.providers.set(p.id, p);
    }
  }

  register(provider: LLMProvider): void {
    this.providers.set(provider.id, provider);
  }

  get(id: ProviderId): LLMProvider | undefined {
    return this.providers.get(id);
  }

  list(): LLMProvider[] {
    return [...this.providers.values()];
  }

  listIds(): ProviderId[] {
    return [...this.providers.keys()];
  }

  getConfiguration(id: ProviderId): ProviderConfiguration {
    return {
      providerId: id,
      enabled: true,
      priority: PROVIDER_PRIORITY[id],
      maxRpm: DEFAULT_MAX_RPM,
      maxTpm: DEFAULT_MAX_TPM,
      timeoutMs: DEFAULT_TIMEOUT_MS,
      costCapUsd: DEFAULT_COST_CAP_USD,
      stub: true,
      phase: LLM_RUNTIME_PHASE,
    };
  }

  allConfigurations(): ProviderConfiguration[] {
    return PROVIDER_IDS.map((id) => this.getConfiguration(id));
  }
}

export const providerRegistry = new ProviderRegistry();

export function listProviderSummaries() {
  return providerRegistry.list().map((p) => ({
    id: p.id,
    label: p.label,
    stub: true as const,
    configuration: providerRegistry.getConfiguration(p.id),
  }));
}
