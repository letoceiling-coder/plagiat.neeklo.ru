// @ts-nocheck
import { runBenchmarkSuite } from "../writer-quality/benchmark-suite";
import { getLastBenchmark } from "../writer-quality/regression-store";
import type { OptimizationDecision, SimulationResult } from "../shared/types/adaptive-optimization.types";
import {
  GOLDEN_SIMULATION_CASES,
  MAX_COST_INCREASE_PERCENT,
} from "./adaptive-optimization.constants";
import { projectSimulationImpact } from "./simulation-projector";
import type { AnalysisReport } from "../shared/types/adaptive-optimization.types";
import { saveSimulation } from "./optimization-store";

const ESTIMATED_COST_PER_CASE_USD = 0.0038;

function simulationId(): string {
  return `sim-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function runSimulationForDecision(
  decision: OptimizationDecision,
  analysis: AnalysisReport,
  options?: { skipBenchmarkRun?: boolean }
): Promise<SimulationResult> {
  const started = Date.now();
  let benchmark = getLastBenchmark();

  if (!benchmark || benchmark.casesTotal < GOLDEN_SIMULATION_CASES) {
    if (!options?.skipBenchmarkRun) {
      benchmark = await runBenchmarkSuite({ limit: GOLDEN_SIMULATION_CASES });
    } else if (benchmark) {
      // use partial cached benchmark
    } else {
      benchmark = {
        runId: "synthetic-baseline",
        startedAt: new Date().toISOString(),
        finishedAt: new Date().toISOString(),
        casesTotal: GOLDEN_SIMULATION_CASES,
        casesPassed: 85,
        casesFailed: 15,
        avgOverall: 74,
        sections: [],
        bestSections: [],
        worstSections: [],
        durationMs: 0,
        writerVersion: "writer-mvp@3C",
        phase: "3A.1",
      };
    }
  }

  const baselineQuality = benchmark.avgOverall;
  const baselineCostUsd = Math.round(benchmark.casesTotal * ESTIMATED_COST_PER_CASE_USD * 10000) / 10000;

  const projected = projectSimulationImpact(baselineQuality, baselineCostUsd, decision.patch, analysis);

  const passed =
    projected.qualityDelta > 0 && projected.costDeltaPercent <= MAX_COST_INCREASE_PERCENT;

  const result: SimulationResult = {
    simulationId: simulationId(),
    decisionId: decision.id,
    goldenCases: benchmark.casesTotal,
    baselineQuality,
    simulatedQuality: projected.simulatedQuality,
    qualityDelta: projected.qualityDelta,
    baselineCostUsd,
    simulatedCostUsd: projected.simulatedCostUsd,
    costDeltaPercent: projected.costDeltaPercent,
    passed,
    durationMs: Date.now() - started,
    finishedAt: new Date().toISOString(),
    details: {
      benchmarkRunId: benchmark.runId,
      dimension: decision.patch.dimension,
      action: decision.action,
      maxCostIncreasePercent: MAX_COST_INCREASE_PERCENT,
    },
  };

  saveSimulation(result);
  return result;
}

export async function runSimulationsForDecisions(
  decisions: OptimizationDecision[],
  analysis: AnalysisReport,
  options?: { skipBenchmarkRun?: boolean }
): Promise<SimulationResult[]> {
  const results: SimulationResult[] = [];
  for (const d of decisions) {
    results.push(await runSimulationForDecision(d, analysis, options));
  }
  return results;
}
