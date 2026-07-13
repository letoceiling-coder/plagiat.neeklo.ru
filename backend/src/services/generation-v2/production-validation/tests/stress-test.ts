// @ts-nocheck
import type { StressTestResult } from "../../shared/types/production-validation.types";
import { runConcurrentLoad } from "../runners/load-runner";

function percentile(values: number[], p: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, idx)];
}

export async function runStressTest(options?: { concurrency?: number; iterations?: number }): Promise<StressTestResult> {
  const concurrency = options?.concurrency ?? 6;
  const iterations = options?.iterations ?? 12;
  const started = Date.now();

  const { latencies, errors, success } = await runConcurrentLoad(concurrency, iterations);
  const successRate = iterations ? Math.round((success / iterations) * 1000) / 10 : 0;
  const avgLatencyMs = latencies.length
    ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
    : 0;

  return {
    concurrency,
    iterations,
    successRate,
    avgLatencyMs,
    p95LatencyMs: percentile(latencies, 95),
    errors: errors.slice(0, 10),
    durationMs: Date.now() - started,
  };
}
