// @ts-nocheck
import type { ProviderId } from "../shared/types/llm-runtime.types";
import type { LLMProvider } from "./provider-interface";
import { providerRegistry } from "./provider-registry";
import { stubProviders } from "./providers/stub-providers";

export class ProviderFactory {
  create(providerId: ProviderId): LLMProvider {
    const provider = providerRegistry.get(providerId);
    if (!provider) throw new Error(`Unknown provider: ${providerId}`);
    return provider;
  }

  createAll(): LLMProvider[] {
    return providerRegistry.list();
  }

  createByPriority(): LLMProvider[] {
    return providerRegistry
      .list()
      .sort(
        (a, b) =>
          providerRegistry.getConfiguration(a.id).priority -
          providerRegistry.getConfiguration(b.id).priority
      );
  }
}

export const providerFactory = new ProviderFactory();

export { stubProviders };
