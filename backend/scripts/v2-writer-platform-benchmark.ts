/**
 * Phase 2E writer platform benchmark (in-memory stub).
 */
import { runWriterPlatformStub, buildStubWriterInput } from "../src/services/generation-v2/writer-platform/writer-execution";
import { validateWriterPlatformArchitecture } from "../src/services/generation-v2/writer-platform/writer-validation";
import { estimateChainCostUsd } from "../src/services/generation-v2/writer-platform/writer-cost-policy";

export async function runWriterPlatformBenchmarkSample() {
  const input = buildStubWriterInput("bench", "task-bench-1");
  const started = Date.now();
  const result = await runWriterPlatformStub(input);
  const validation = validateWriterPlatformArchitecture();
  return { result, validation, wallMs: Date.now() - started };
}

if (require.main === module) {
  runWriterPlatformBenchmarkSample()
    .then(({ result, validation, wallMs }) => {
      console.log("--- Phase 2E Writer Platform Benchmark ---");
      console.log("Session state:", result.session.state);
      console.log("Agents run:", result.execution.statistics.agentsRun);
      console.log("Artifacts:", result.execution.artifacts.length);
      console.log("Quality score:", result.execution.quality?.overallScore);
      console.log("Quality gate:", result.execution.quality?.qualityGatePassed);
      console.log("Retry count:", result.execution.statistics.retryCount);
      console.log("Est. chain cost USD:", estimateChainCostUsd());
      console.log("Architecture validation:", validation.ok);
      console.log("Wall clock ms:", wallMs);
      console.log("LLM enabled: false");
    })
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
