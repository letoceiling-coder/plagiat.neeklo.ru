// @ts-nocheck
import type { ExecutionTaskRecord } from "../shared/types/execution.types";
import { STUB_DELAY_MAX_MS, STUB_DELAY_MIN_MS } from "./execution-constants";
import { buildStubResult, stubModelPool } from "./stub-model-pool";

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function randomDelay(): number {
  return STUB_DELAY_MIN_MS + Math.floor(Math.random() * (STUB_DELAY_MAX_MS - STUB_DELAY_MIN_MS));
}

/** Stub failure rate ~5% for retry testing (only when retries remain). */
function shouldSimulateFailure(task: ExecutionTaskRecord): boolean {
  if (task.retryCount >= task.maxRetries) return false;
  return Math.random() < 0.05;
}

export class WorkerPool {
  constructor(private readonly size: number) {}

  get parallelism(): number {
    return this.size;
  }

  async executeStub(task: ExecutionTaskRecord): Promise<{ ok: boolean; result?: ReturnType<typeof buildStubResult>; error?: string }> {
    const delay = randomDelay();
    return stubModelPool.withModel(task.targetModel, async (provider) => {
      await sleep(delay);
      if (shouldSimulateFailure(task)) {
        return { ok: false, error: `Stub transient failure (${provider.id})` };
      }
      return { ok: true, result: buildStubResult(provider.id, delay) };
    });
  }
}

export const workerPool = new WorkerPool(3);
