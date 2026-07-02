/**
 * Phase 5B — Adaptive Optimization cycle CLI.
 * Usage: node node_modules/tsx/dist/cli.mjs scripts/v5b-adaptive-optimization-cycle.ts [--dry-run] [--skip-benchmark]
 */
import {
  runOptimizationCycle,
  getDecisionEngineReport,
  getSimulationReport,
  getOptimizationHistory,
  getOptimizationDashboard,
} from "../src/services/generation-v2/adaptive-optimization";

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const skipBenchmark = process.argv.includes("--skip-benchmark") || dryRun;

  console.log("Phase 5B — Adaptive Optimization Cycle");
  console.log(`dryRun=${dryRun} skipBenchmark=${skipBenchmark}`);

  const report = await runOptimizationCycle({ dryRun, skipBenchmarkRun: skipBenchmark });

  console.log("\n--- Decision Engine ---");
  console.log(`Decisions: ${report.decisions.length}`);
  for (const d of report.decisions) {
    console.log(`  [${d.dimension}] ${d.action} conf=${d.confidence} → ${String(d.patch.to)}`);
  }

  console.log("\n--- Simulation Report ---");
  for (const s of report.simulations) {
    console.log(
      `  ${s.simulationId}: Δq=${s.qualityDelta} cost=${s.costDeltaPercent}% passed=${s.passed} cases=${s.goldenCases}`
    );
  }

  console.log(`\nCandidates created: ${report.candidates.length}`);

  const simReport = getSimulationReport(10);
  console.log(`\nStored simulations: ${simReport.total} (passed ${simReport.passed})`);

  const dashboard = getOptimizationDashboard();
  console.log(`\nDashboard: pending=${dashboard.candidatesPending} config=v${dashboard.activeConfigVersion}`);

  const history = getOptimizationHistory(5);
  console.log("\nRecent history:");
  for (const h of history) {
    console.log(`  ${h.at} ${h.action}: ${h.summary}`);
  }

  const decisionPreview = getDecisionEngineReport();
  console.log(`\nAnalysis insights: ${decisionPreview.analysis.insights.join("; ") || "none"}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
