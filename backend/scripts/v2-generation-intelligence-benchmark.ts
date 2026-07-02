/**
 * Phase 2C generation intelligence benchmark (in-memory).
 */
import { runWritingBenchmarkSample } from "./v2-writing-benchmark";
import { runGenerationIntelligence } from "../src/services/generation-v2/generation-intelligence/generation-pipeline";
import { PROJECT_COST_CAP_USD, PROJECT_TOKEN_CAP } from "../src/services/generation-v2/generation-intelligence/generation-constants";

export function runGenerationIntelligenceBenchmarkSample() {
  const writing = runWritingBenchmarkSample();
  const packages = writing.chapterPackages.flatMap((ch) => ch.sections);

  return runGenerationIntelligence({
    projectId: "bench",
    topic: "Цифровая трансформация",
    writingPackages: packages,
    projectCostCapUsd: PROJECT_COST_CAP_USD,
    projectTokenCap: PROJECT_TOKEN_CAP,
  });
}

if (require.main === module) {
  const result = runGenerationIntelligenceBenchmarkSample();
  console.log("--- Phase 2C Generation Intelligence Benchmark ---");
  console.log("Generation tasks:", result.tasks.length);
  console.log("Estimated cost USD:", result.metrics.totalEstimatedCostUsd);
  console.log("Estimated time ms:", result.metrics.totalEstimatedTimeMs);
  console.log("Parallel waves:", result.metrics.parallelWaves);
  console.log("Critical path ms:", result.metrics.criticalPathMs);
  console.log("Token input total:", result.metrics.tokenDistribution.totalInput);
  console.log("Token output total:", result.metrics.tokenDistribution.totalOutput);
  console.log("Avg input/task:", result.metrics.tokenDistribution.avgInputPerTask);
  console.log("Validation OK:", result.metrics.validationOk);
  console.log("Models:", result.metrics.modelsUsed);
}
