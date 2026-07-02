/**
 * Phase 3A.1 writer quality benchmark (100 golden cases).
 */
import { runBenchmarkSuite } from "../src/services/generation-v2/writer-quality/benchmark-suite";
import { buildQualityReport } from "../src/services/generation-v2/writer-quality/quality-report";
import { GOLDEN_DATASET } from "../src/services/generation-v2/writer-quality/golden-dataset";

async function main() {
  const limitArg = process.argv.find((a) => a.startsWith("--limit="));
  const limit = limitArg ? Number(limitArg.split("=")[1]) : undefined;

  console.log(`--- Phase 3A.1 Writer Quality Benchmark ---`);
  console.log(`Dataset size: ${GOLDEN_DATASET.length}${limit ? ` (running ${limit})` : ""}`);

  const result = await runBenchmarkSuite(limit ? { limit } : undefined);
  const report = buildQualityReport();

  console.log("Run ID:", result.runId);
  console.log("Cases:", result.casesTotal, "passed:", result.casesPassed, "failed:", result.casesFailed);
  console.log("Avg overall:", result.avgOverall);
  console.log("Duration ms:", result.durationMs);
  console.log("Prompt regression OK:", report.promptRegressionOk);
  console.log("\nBest section:", result.bestSections[0]?.topic, result.bestSections[0]?.scores.overall);
  console.log("Worst section:", result.worstSections[0]?.topic, result.worstSections[0]?.scores.overall);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
