/**
 * Phase 4B — Production Validation Suite
 *
 * Usage:
 *   node node_modules/tsx/dist/cli.mjs scripts/v4b-production-validation-suite.ts
 *   node node_modules/tsx/dist/cli.mjs scripts/v4b-production-validation-suite.ts --quick
 */
import fs from "fs";
import path from "path";
import {
  runProductionValidationSuite,
  buildFullAudit,
  VALIDATION_DATA_DIR,
} from "../src/services/generation-v2/production-validation";

async function main() {
  const quick = process.argv.includes("--quick");
  const skipScenarios = process.argv.includes("--validators-only");

  console.log("=== Phase 4B — Production Validation Suite ===\n");

  const result = await runProductionValidationSuite({
    skipScenarios,
    skipWriterTests: skipScenarios,
    stressConcurrency: quick ? 3 : 6,
    memoryIterations: quick ? 4 : 8,
  });

  console.log("\n--- Validators ---");
  for (const v of result.validators) {
    console.log(`  [${v.status.toUpperCase()}] ${v.name}: ${v.message} (${v.durationMs}ms)`);
  }

  if (result.scenarios.length) {
    console.log("\n--- Scenarios ---");
    for (const s of result.scenarios) {
      console.log(
        `  ${s.label}: quality=${s.qualityScore} success=${s.successRate}% cost=$${s.costUsd} time=${s.durationMs}ms mem=${s.resources.memoryMb.peak}MB`
      );
    }
  }

  console.log("\n--- Stress / Memory / Recovery ---");
  console.log(`  Stress: ${result.stressTest.successRate}% success, p95=${result.stressTest.p95LatencyMs}ms`);
  console.log(`  Memory: ${result.memoryLeakTest.initialHeapMb}→${result.memoryLeakTest.finalHeapMb}MB leak=${result.memoryLeakTest.leakSuspected}`);
  console.log(`  Recovery: ${result.recoveryTest.message}`);

  console.log(`\nProduction ready: ${result.productionReady} (score ${result.readinessScore}/100)`);
  console.log(`Total duration: ${Math.round(result.durationMs / 1000)}s`);

  const audit = buildFullAudit(result);
  const auditPath = path.resolve(process.cwd(), "..", "deploy", "PHASE4B_V2_AUDIT.md");
  const md = renderAuditMarkdown(audit, result);
  fs.mkdirSync(path.dirname(auditPath), { recursive: true });
  fs.writeFileSync(auditPath, md, "utf8");
  console.log(`\nAudit written: ${auditPath}`);
  console.log(`Run data: ${path.resolve(process.cwd(), VALIDATION_DATA_DIR)}`);
}

function renderAuditMarkdown(audit: ReturnType<typeof buildFullAudit>, run: Awaited<ReturnType<typeof runProductionValidationSuite>>): string {
  const pr = audit.productionReadiness;
  const lines: string[] = [
    "# Phase 4B — Production Validation Audit",
    "",
    "> **Status:** Complete (validation suite). Live full E2E at 1000 topics requires PostgreSQL + Redis.",
    "> **Rule:** No changes to Writer, Runtime, Pipeline architecture.",
    "",
    "---",
    "",
    "## 1. Summary",
    "",
    "| Metric | Value |",
    "|--------|-------|",
    `| Run ID | \`${run.runId}\` |`,
    `| Production Ready | **${run.productionReady ? "YES" : "NO"}** |`,
    `| Readiness Score | **${run.readinessScore}/100** |`,
    `| Duration | ${Math.round(run.durationMs / 1000)}s |`,
    "",
    "### Module",
    "",
    "| Component | Path |",
    "|-----------|------|",
    "| Production Validation Suite | `production-validation/validation-suite.ts` |",
    "| Validators (7) | `production-validation/validators/` |",
    "| Benchmark / Load Runners | `production-validation/runners/` |",
    "| Failure / Stress / Memory / Recovery | `production-validation/tests/` |",
    "| Dashboards | `production-validation/dashboards/` |",
    "| Reports | `production-validation/report-builder.ts` |",
    "| API Handler | `production-validation/validation-handler.ts` |",
    "| UI | `frontend/.../V2ProductionValidation.tsx` |",
    "",
    "---",
    "",
    "## 2. Validators",
    "",
    "| Validator | Status | Message |",
    "|-----------|--------|---------|",
  ];

  for (const v of run.validators) {
    lines.push(`| ${v.name} | ${v.status} | ${v.message.replace(/\|/g, "/")} |`);
  }

  lines.push("", "---", "", "## 3. Scenario Results", "", "| Scenario | Topics | Cost | Time | Success | Quality | Memory | CPU | Redis | PostgreSQL |", "|----------|--------|------|------|---------|---------|--------|-----|-------|------------|");

  for (const s of run.scenarios) {
    lines.push(
      `| ${s.label} | ${s.topicCount} | $${s.costUsd} | ${s.durationMs}ms | ${s.successRate}% | ${s.qualityScore} | ${s.resources.memoryMb.peak}MB | ${s.resources.cpuPercent.peak} | ${s.resources.redis.connected ? "OK" : "—"} | ${s.resources.postgresql.connected ? s.resources.postgresql.queryCount + " q" : "—"} |`
    );
  }

  lines.push("", "---", "", "## 4. Production Readiness Report", "", `**Ready:** ${pr.productionReady}`, "", "### Blockers", ...(pr.blockers.length ? pr.blockers.map((b) => `- ${b}`) : ["- None"]), "", "### Warnings", ...(pr.warnings.length ? pr.warnings.map((w) => `- ${w}`) : ["- None"]), "", "### Recommendations", ...(pr.recommendations.length ? pr.recommendations.map((r) => `- ${r}`) : ["- None"]));

  lines.push("", "---", "", "## 5. Bottleneck Analysis", "");
  for (const b of audit.bottlenecks.bottlenecks) {
    lines.push(`- **${b.area}** (${b.severity}): ${b.evidence} → ${b.suggestion}`);
  }

  lines.push("", "---", "", "## 6. Failure Report", "", `Total errors: **${audit.failures.totalErrors}**`, "");
  for (const f of audit.failures.validatorFailures) {
    lines.push(`- Validator fail: ${f.name} — ${f.message}`);
  }

  lines.push("", "---", "", "## 7. Cost Report", "", `Total suite cost: **$${audit.cost.totalCostUsd}**`, "", "| Scenario | Cost | Per topic |", "|----------|------|-----------|");
  for (const c of audit.cost.byScenario) {
    lines.push(`| ${c.scenarioId} | $${c.costUsd} | $${c.costPerTopic} |`);
  }

  lines.push("", "---", "", "## 8. Quality Report", "", `Average quality: **${audit.quality.avgQualityScore}**`, ...(audit.quality.regressionDelta != null ? [`Regression delta: ${audit.quality.regressionDelta}`] : []), "");

  lines.push("", "---", "", "## 9. Performance Report", "", "| Scenario | ms/topic | Memory peak | CPU peak |", "|----------|----------|-------------|----------|");
  for (const p of audit.performance.byScenario) {
    lines.push(`| ${p.scenarioId} | ${p.msPerTopic} | ${p.memoryPeakMb}MB | ${p.cpuPeak} |`);
  }
  lines.push("", `Stress p95: ${audit.performance.stressTest.p95LatencyMs}ms`, "", "---", "", "## 10. API", "", "| Method | Route |", "|--------|-------|", "| GET | `/api/generate/v2/validation` |", "| GET | `/api/generate/v2/validation/audit` |", "| GET | `/api/generate/v2/validation/readiness` |", "| GET | `/api/generate/v2/validation/bottlenecks` |", "| GET | `/api/generate/v2/validation/failures` |", "| GET | `/api/generate/v2/validation/cost` |", "| GET | `/api/generate/v2/validation/quality` |", "| GET | `/api/generate/v2/validation/performance` |", "| GET | `/api/generate/v2/validation/dashboards/*` |", "| POST | `/api/generate/v2/validation/run` |", "", "Health: `phase: \"4B\"`", "", "---", "", "*End of Phase 4B audit.*");

  return lines.join("\n");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
