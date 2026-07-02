/**
 * Phase 3C — Writer Optimization benchmark (100 golden cases).
 */
import { runBenchmarkSuite } from "../src/services/generation-v2/writer-quality/benchmark-suite";
import { buildQualityReport } from "../src/services/generation-v2/writer-quality/quality-report";
import { GOLDEN_DATASET } from "../src/services/generation-v2/writer-quality/golden-dataset";
import { resetCostTracker, getCostTotal } from "../src/services/generation-v2/llm-runtime/cost-tracker";
import { resetUsageTracker, getUsageSnapshot } from "../src/services/generation-v2/llm-runtime/usage-tracker";
import { WRITER_MVP_PHASE } from "../src/services/generation-v2/writer-mvp/writer-mvp.constants";

function rankSections<T extends { scores: { overall: number }; caseId: string; topic: string }>(
  sections: T[],
  best: boolean,
  limit: number
): T[] {
  return [...sections]
    .sort((a, b) => (best ? b.scores.overall - a.scores.overall : a.scores.overall - b.scores.overall))
    .slice(0, limit);
}

async function main() {
  resetCostTracker();
  resetUsageTracker();

  console.log(`--- Phase ${WRITER_MVP_PHASE} Writer Optimization Benchmark ---`);
  console.log(`Dataset: ${GOLDEN_DATASET.length} cases`);

  const result = await runBenchmarkSuite();
  const report = buildQualityReport();
  const usage = getUsageSnapshot()["stub-claude"];
  const costUsd = getCostTotal();
  const avgCaseMs = Math.round(result.durationMs / result.casesTotal);
  const best20 = rankSections(result.sections, true, 20);
  const worst20 = rankSections(result.sections, false, 20);
  const baseline = report.regressionHistory.find((r) => r.writerVersion === "writer-mvp@3B" && r.casesTotal === 100);

  console.log("\n=== Summary ===");
  console.log("Run ID:", result.runId);
  console.log("Avg overall:", result.avgOverall);
  console.log("Passed:", result.casesPassed, "/", result.casesTotal);
  console.log("Total cost USD:", costUsd.toFixed(4));
  console.log("Avg case ms:", avgCaseMs);
  console.log("Total tokens:", usage.totalTokens);

  console.log("\n=== Regression vs 3B ===");
  if (baseline) {
    console.log("3B avg:", baseline.avgOverall, "→ 3C:", result.avgOverall, "delta:", (result.avgOverall - baseline.avgOverall).toFixed(1));
  }

  console.log("\n=== Best 20 ===");
  for (const s of best20) console.log(s.scores.overall, s.caseId, s.topic.slice(0, 50));

  console.log("\n=== Worst 20 ===");
  for (const s of worst20) console.log(s.scores.overall, s.caseId, s.topic.slice(0, 50));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
