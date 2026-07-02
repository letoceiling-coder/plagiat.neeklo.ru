/**
 * Phase 3C — aggregate quality issues across 100 golden cases.
 */
import { GOLDEN_DATASET } from "../src/services/generation-v2/writer-quality/golden-dataset";
import { buildSyntheticWriterContext } from "../src/services/generation-v2/writer-quality/synthetic-context-builder";
import { runWriterMvp } from "../src/services/generation-v2/writer-mvp/writer-engine";
import { scoreWriterOutput } from "../src/services/generation-v2/writer-quality/quality-scorer";

async function main() {
  const issueCounts = new Map<string, number>();
  const dimTotals: Record<string, number> = {};

  for (const golden of GOLDEN_DATASET) {
    const ctx = buildSyntheticWriterContext(golden);
    const result = await runWriterMvp(ctx);
    const scored = scoreWriterOutput(golden, result.output);
    for (const issue of scored.issues) {
      issueCounts.set(issue, (issueCounts.get(issue) ?? 0) + 1);
    }
    for (const [k, v] of Object.entries(scored.scores)) {
      dimTotals[k] = (dimTotals[k] ?? 0) + v;
    }
  }

  const sorted = [...issueCounts.entries()].sort((a, b) => b[1] - a[1]);
  console.log("=== Top Issues ===");
  for (const [issue, count] of sorted.slice(0, 25)) {
    console.log(`${count}\t${issue}`);
  }
  console.log("\n=== Avg Dimension Scores ===");
  for (const [k, total] of Object.entries(dimTotals).sort((a, b) => a[0].localeCompare(b[0]))) {
    console.log(k, Math.round((total / GOLDEN_DATASET.length) * 10) / 10);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
