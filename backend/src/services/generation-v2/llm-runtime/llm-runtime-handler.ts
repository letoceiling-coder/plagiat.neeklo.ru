// @ts-nocheck
import {
  getRuntimeOverview,
  runRuntimeStubTest,
  listProviderSummaries,
  buildLLMRequest,
} from "./provider-manager";
import { getProviderConfigurationExport } from "./provider-configuration";
import { getRuntimeHealthSnapshot } from "./provider-health";
import { getProviderMetrics } from "./provider-metrics";
import { validateProviderPlatform } from "./provider-validation";
import { modelRegistry } from "./model-registry";
import { capabilityRegistry } from "./capability-registry";

export async function getRuntimeResponse() {
  const overview = getRuntimeOverview();
  const validation = validateProviderPlatform();
  const health = await getRuntimeHealthSnapshot();
  return {
    ...overview,
    validation,
    health,
    capabilities: capabilityRegistry.list(),
    capabilityMatrix: capabilityRegistry.matrix(),
  };
}

export async function getRuntimeProvidersResponse() {
  return {
    providers: listProviderSummaries(),
    configurations: getProviderConfigurationExport(),
  };
}

export function getRuntimeModelsResponse() {
  return { models: modelRegistry.list(), count: modelRegistry.list().length };
}

export function getRuntimeCapabilitiesResponse() {
  return {
    capabilities: capabilityRegistry.list(),
    matrix: capabilityRegistry.matrix(),
  };
}

export async function getRuntimeHealthResponse() {
  return getRuntimeHealthSnapshot();
}

export function getRuntimeMetricsResponse() {
  return getProviderMetrics();
}

export async function postRuntimeTest(body?: { modelId?: string }) {
  return runRuntimeStubTest(body);
}
