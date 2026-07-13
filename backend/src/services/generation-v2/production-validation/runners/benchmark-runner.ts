// @ts-nocheck
import { GOLDEN_DATASET } from "../../writer-quality/golden-dataset";
import { runBenchmarkSuite } from "../../writer-quality/benchmark-suite";
import { resetCostTracker, getCostTotal } from "../../llm-runtime/cost-tracker";
import { resetUsageTracker } from "../../llm-runtime/usage-tracker";
import type { ScenarioId, ScenarioResult } from "../../shared/types/production-validation.types";
import { SCENARIO_DEFINITIONS } from "../production-validation.constants";
import { ResourceSampler } from "../resource-sampler";
import { runLoadSimulation } from "./load-runner";

function def(id: ScenarioId) {
  const d = SCENARIO_DEFINITIONS.find((s) => s.id === id);
  if (!d) throw new Error(`Unknown scenario ${id}`);
  return d;
}

export async function runBenchmarkScenario(
  scenarioId: ScenarioId,
  sampler: ResourceSampler,
  infra: { redisConnected: boolean; postgresConnected: boolean }
): Promise<ScenarioResult> {
  const scenario = def(scenarioId);
  const startedAt = new Date().toISOString();
  const started = Date.now();
  resetCostTracker();
  resetUsageTracker();
  sampler.start(400);

  if (scenario.mode === "load-simulation") {
    const load = await runLoadSimulation(scenario.topicCount, sampler);
    sampler.stop();
    return {
      scenarioId,
      label: scenario.label,
      topicCount: scenario.topicCount,
      mode: "load-simulation",
      costUsd: load.costUsd,
      durationMs: Date.now() - started,
      errors: load.errors,
      errorCount: load.errors.length,
      successRate: load.successRate,
      qualityScore: load.qualityScore,
      casesPassed: load.casesPassed,
      casesTotal: load.casesTotal,
      resources: sampler.summarize(infra.redisConnected, infra.postgresConnected),
      startedAt,
      finishedAt: new Date().toISOString(),
    };
  }

  const limit = Math.min(scenario.topicCount, GOLDEN_DATASET.length);
  const errors: string[] = [];

  let bench;
  try {
    bench = await runBenchmarkSuite({ limit });
  } catch (e) {
    errors.push(e instanceof Error ? e.message : "Benchmark failed");
    sampler.stop();
    return {
      scenarioId,
      label: scenario.label,
      topicCount: limit,
      mode: "benchmark",
      costUsd: getCostTotal(),
      durationMs: Date.now() - started,
      errors,
      errorCount: errors.length,
      successRate: 0,
      qualityScore: 0,
      casesPassed: 0,
      casesTotal: limit,
      resources: sampler.summarize(infra.redisConnected, infra.postgresConnected),
      startedAt,
      finishedAt: new Date().toISOString(),
    };
  }

  sampler.stop();
  const successRate = bench.casesTotal ? Math.round((bench.casesPassed / bench.casesTotal) * 1000) / 10 : 0;

  return {
    scenarioId,
    label: scenario.label,
    topicCount: bench.casesTotal,
    mode: "benchmark",
    costUsd: Math.round(getCostTotal() * 10000) / 10000,
    durationMs: bench.durationMs,
    errors,
    errorCount: bench.casesFailed,
    successRate,
    qualityScore: bench.avgOverall,
    casesPassed: bench.casesPassed,
    casesTotal: bench.casesTotal,
    resources: sampler.summarize(infra.redisConnected, infra.postgresConnected),
    startedAt,
    finishedAt: new Date().toISOString(),
  };
}

export async function runAllBenchmarkScenarios(
  sampler: ResourceSampler,
  infra: { redisConnected: boolean; postgresConnected: boolean }
): Promise<ScenarioResult[]> {
  const results: ScenarioResult[] = [];
  for (const s of SCENARIO_DEFINITIONS) {
    results.push(await runBenchmarkScenario(s.id, sampler, infra));
  }
  return results;
}
