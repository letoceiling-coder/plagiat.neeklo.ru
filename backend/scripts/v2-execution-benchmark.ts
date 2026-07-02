/**
 * Phase 2D execution orchestrator benchmark (in-memory, stub workers).
 */
import { runGenerationIntelligenceBenchmarkSample } from "./v2-generation-intelligence-benchmark";
import { buildInitialExecutionState, orchestrateExecution } from "../src/services/generation-v2/execution/generation-orchestrator";

export async function runExecutionBenchmarkSample() {
  const gen = runGenerationIntelligenceBenchmarkSample();
  const state = buildInitialExecutionState("bench", gen.tasks, gen.dag, gen.metrics);
  const started = Date.now();
  const result = await orchestrateExecution(state);
  return {
    ...result,
    wallMs: Date.now() - started,
  };
}

if (require.main === module) {
  runExecutionBenchmarkSample()
    .then(({ state, wallMs }) => {
      console.log("--- Phase 2D Execution Orchestrator Benchmark ---");
      console.log("Status:", state.control.status);
      console.log("Tasks total:", state.progress.tasksTotal);
      console.log("Tasks completed:", state.progress.tasksCompleted);
      console.log("Progress %:", state.progress.percentComplete);
      console.log("Retry count:", state.metrics.retryCount);
      console.log("Failure rate:", state.metrics.failureRate);
      console.log("Avg run ms:", state.metrics.avgRunTimeMs);
      console.log("Critical path ms:", state.metrics.criticalPathMs);
      console.log("Est. cost USD (2C):", state.metrics.estimatedCostUsd);
      console.log("Wall clock ms:", wallMs);
      console.log("Parallelism:", state.metrics.parallelism);
    })
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
