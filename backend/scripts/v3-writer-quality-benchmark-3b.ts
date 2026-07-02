/**
 * Phase 3B — Writer Quality Benchmark (100 golden cases) with production Claude adapter metrics.
 */
import { runBenchmarkSuite } from "../src/services/generation-v2/writer-quality/benchmark-suite";
import { buildQualityReport } from "../src/services/generation-v2/writer-quality/quality-report";
import { GOLDEN_DATASET } from "../src/services/generation-v2/writer-quality/golden-dataset";
import { resetCostTracker, getCostTotal } from "../src/services/generation-v2/llm-runtime/cost-tracker";
import { resetUsageTracker, getUsageSnapshot } from "../src/services/generation-v2/llm-runtime/usage-tracker";
import {
  getWriterAdapterMode,
  getWriterClaudeModel,
  isWriterLlmAvailable,
} from "../src/services/generation-v2/writer-mvp/writer-production.config";
import { WRITER_MVP_PHASE } from "../src/services/generation-v2/writer-mvp/writer-mvp.constants";

function rankSections<T extends { scores: { overall: number } }>(sections: T[], best: boolean, limit: number): T[] {
  return [...sections]
    .sort((a, b) => (best ? b.scores.overall - a.scores.overall : a.scores.overall - b.scores.overall))
    .slice(0, limit);
}

async function main() {
  const limitArg = process.argv.find((a) => a.startsWith("--limit="));
  const limit = limitArg ? Number(limitArg.split("=")[1]) : undefined;

  resetCostTracker();
  resetUsageTracker();

  console.log(`--- Phase ${WRITER_MVP_PHASE} Writer Quality Benchmark ---`);
  console.log(`Adapter mode: ${getWriterAdapterMode()}`);
  console.log(`Claude model: ${getWriterClaudeModel()}`);
  console.log(`LLM available: ${isWriterLlmAvailable()}`);
  console.log(`Dataset size: ${GOLDEN_DATASET.length}${limit ? ` (running ${limit})` : ""}`);

  const result = await runBenchmarkSuite(limit ? { limit } : undefined);
  const report = buildQualityReport();
  const usage = getUsageSnapshot()["stub-claude"];
  const costUsd = getCostTotal();
  const avgCaseMs = Math.round(result.durationMs / result.casesTotal);
  const best10 = rankSections(result.sections, true, 10);
  const worst10 = rankSections(result.sections, false, 10);
  const prev = report.regressionHistory[report.regressionHistory.length - 2];

  console.log("\n=== Summary ===");
  console.log("Run ID:", result.runId);
  console.log("Cases:", result.casesTotal, "passed:", result.casesPassed, "failed:", result.casesFailed);
  console.log("Avg overall:", result.avgOverall);
  console.log("Total duration ms:", result.durationMs);
  console.log("Avg case ms:", avgCaseMs);
  console.log("Total cost USD:", costUsd.toFixed(4));
  console.log("Total tokens:", usage.totalTokens, `(in ${usage.inputTokens}, out ${usage.outputTokens})`);
  console.log("Requests:", usage.requests);
  console.log("Prompt regression OK:", report.promptRegressionOk);

  console.log("\n=== Regression ===");
  if (prev) {
    const delta = Math.round((result.avgOverall - prev.avgOverall) * 10) / 10;
    console.log("Previous avg:", prev.avgOverall, `(${prev.writerVersion})`);
    console.log("Delta:", delta >= 0 ? `+${delta}` : delta);
  } else {
    console.log("No previous run in history");
  }

  console.log("\n=== Best 10 ===");
  for (const s of best10) {
    console.log(`${s.scores.overall}\t${s.caseId}\t${s.topic}`);
  }

  console.log("\n=== Worst 10 ===");
  for (const s of worst10) {
    console.log(`${s.scores.overall}\t${s.caseId}\t${s.topic}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
