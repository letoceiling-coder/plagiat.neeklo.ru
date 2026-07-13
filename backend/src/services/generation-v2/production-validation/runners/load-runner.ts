// @ts-nocheck
import { GOLDEN_DATASET } from "../../writer-quality/golden-dataset";
import { buildSyntheticWriterContext } from "../../writer-quality/synthetic-context-builder";
import { runWriterMvp } from "../../writer-mvp/writer-engine";
import { scoreWriterOutput } from "../../writer-quality/quality-scorer";
import { resetCostTracker, getCostTotal } from "../../llm-runtime/cost-tracker";
import { resetUsageTracker } from "../../llm-runtime/usage-tracker";
import type { ResourceSampler } from "../resource-sampler";

const SAMPLE_BATCH = 25;
const CONCURRENCY = 4;

export interface LoadSimulationResult {
  costUsd: number;
  successRate: number;
  qualityScore: number;
  casesPassed: number;
  casesTotal: number;
  errors: string[];
}

async function runWriterCase(index: number): Promise<{ passed: boolean; overall: number; error?: string }> {
  const golden = GOLDEN_DATASET[index % GOLDEN_DATASET.length];
  try {
    const ctx = buildSyntheticWriterContext(golden);
    const writerResult = await runWriterMvp(ctx);
    const scored = scoreWriterOutput(golden, writerResult.output);
    return { passed: scored.passed, overall: scored.scores.overall };
  } catch (e) {
    return { passed: false, overall: 0, error: e instanceof Error ? e.message : "Writer error" };
  }
}

export async function runLoadSimulation(
  topicCount: number,
  _sampler: ResourceSampler
): Promise<LoadSimulationResult> {
  resetCostTracker();
  resetUsageTracker();

  const sampleSize = Math.min(SAMPLE_BATCH, topicCount);
  const scaleFactor = topicCount / sampleSize;
  const errors: string[] = [];
  let passed = 0;
  let qualitySum = 0;
  let completed = 0;

  const indices = Array.from({ length: sampleSize }, (_, i) => i);

  for (let i = 0; i < indices.length; i += CONCURRENCY) {
    const batch = indices.slice(i, i + CONCURRENCY);
    const results = await Promise.all(batch.map((idx) => runWriterCase(idx)));
    for (const r of results) {
      completed += 1;
      qualitySum += r.overall;
      if (r.passed) passed += 1;
      if (r.error) errors.push(r.error);
    }
  }

  const sampledSuccessRate = completed ? (passed / completed) * 100 : 0;
  const sampledQuality = completed ? qualitySum / completed : 0;
  const extrapolatedPassed = Math.round(passed * scaleFactor);
  const sampleCost = getCostTotal();

  return {
    costUsd: Math.round(sampleCost * scaleFactor * 10000) / 10000,
    successRate: Math.round(sampledSuccessRate * 10) / 10,
    qualityScore: Math.round(sampledQuality * 10) / 10,
    casesPassed: extrapolatedPassed,
    casesTotal: topicCount,
    errors: errors.slice(0, 10),
  };
}

export async function runConcurrentLoad(
  concurrency: number,
  iterations: number
): Promise<{ latencies: number[]; errors: string[]; success: number }> {
  const latencies: number[] = [];
  const errors: string[] = [];
  let success = 0;

  for (let round = 0; round < iterations; round += concurrency) {
    const batch = Math.min(concurrency, iterations - round);
    const started = Date.now();
    const tasks = Array.from({ length: batch }, (_, i) => runWriterCase(round + i));
    const results = await Promise.all(tasks);
    const elapsed = Date.now() - started;
    latencies.push(Math.round(elapsed / batch));

    for (const r of results) {
      if (r.passed) success += 1;
      if (r.error) errors.push(r.error);
    }
  }

  return { latencies, errors, success };
}
