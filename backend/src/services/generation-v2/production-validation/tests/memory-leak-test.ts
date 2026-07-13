// @ts-nocheck
import type { MemoryLeakTestResult } from "../../shared/types/production-validation.types";
import { GOLDEN_DATASET } from "../../writer-quality/golden-dataset";
import { buildSyntheticWriterContext } from "../../writer-quality/synthetic-context-builder";
import { runWriterMvp } from "../../writer-mvp/writer-engine";

const LEAK_THRESHOLD_PERCENT = 35;

export async function runMemoryLeakTest(iterations = 8): Promise<MemoryLeakTestResult> {
  const started = Date.now();
  if (global.gc) global.gc();
  const initialHeapMb = Math.round((process.memoryUsage().heapUsed / 1024 / 1024) * 10) / 10;

  for (let i = 0; i < iterations; i++) {
    const golden = GOLDEN_DATASET[i % GOLDEN_DATASET.length];
    const ctx = buildSyntheticWriterContext(golden);
    await runWriterMvp(ctx);
  }

  if (global.gc) global.gc();
  const finalHeapMb = Math.round((process.memoryUsage().heapUsed / 1024 / 1024) * 10) / 10;
  const growthMb = Math.round((finalHeapMb - initialHeapMb) * 10) / 10;
  const growthPercent = initialHeapMb > 0 ? Math.round((growthMb / initialHeapMb) * 1000) / 10 : 0;

  return {
    iterations,
    initialHeapMb,
    finalHeapMb,
    growthMb,
    growthPercent,
    leakSuspected: growthPercent > LEAK_THRESHOLD_PERCENT && growthMb > 50,
    durationMs: Date.now() - started,
  };
}
