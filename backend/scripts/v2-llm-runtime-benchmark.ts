/**
 * Phase 2F LLM runtime benchmark (stub providers only).
 */
import { runRuntimeStubTest, getRuntimeOverview } from "../src/services/generation-v2/llm-runtime/provider-manager";
import { validateProviderPlatform } from "../src/services/generation-v2/llm-runtime/provider-validation";

export async function runLlmRuntimeBenchmarkSample() {
  const started = Date.now();
  const overview = getRuntimeOverview();
  const validation = validateProviderPlatform();
  const result = await runRuntimeStubTest({ modelId: "stub-claude/sonnet" });
  return { overview, validation, result, wallMs: Date.now() - started };
}

if (require.main === module) {
  runLlmRuntimeBenchmarkSample()
    .then(({ overview, validation, result, wallMs }) => {
      console.log("--- Phase 2F LLM Runtime Benchmark ---");
      console.log("Providers:", overview.providerCount);
      console.log("Models:", overview.modelCount);
      console.log("Capabilities:", overview.capabilityCount);
      console.log("Validation OK:", validation.ok);
      console.log("Test OK:", result.ok);
      console.log("Latency ms:", result.response.latencyMs);
      console.log("Content:", result.response.content);
      console.log("Provider chain:", result.providerChain.join(" -> "));
      console.log("Total requests:", result.metrics.totalRequests);
      console.log("Wall clock ms:", wallMs);
      console.log("LLM enabled:", overview.llmCallsEnabled);
    })
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
