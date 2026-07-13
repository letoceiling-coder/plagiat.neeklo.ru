// @ts-nocheck
import { providerRegistry } from "./provider-registry";

export function getProviderConfigurationExport() {
  return providerRegistry.allConfigurations();
}
