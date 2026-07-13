// @ts-nocheck
import type { ExecutionMetrics, ExecutionState } from "../shared/types/execution.types";
import { EXECUTION_PHASE } from "./execution-constants";
import { criticalPathMs } from "./dependency-resolver";

export function collectExecutionMetrics(state: ExecutionState): ExecutionMetrics {
  const { tasks } = state;
  const runTimes = tasks.map((t) => t.runTimeMs).filter((v): v is number => v != null);
  const queueTimes = tasks.map((t) => t.queueTimeMs).filter((v): v is number => v != null);
  const failed = tasks.filter((t) => t.state === "Failed" || (t.error && t.retryCount >= t.maxRetries)).length;
  const retryCount = tasks.reduce((s, t) => s + t.retryCount, 0);
  const running = tasks.filter((t) => t.state === "Running").length;

  const avg = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

  return {
    taskCount: tasks.length,
    avgRunTimeMs: Math.round(avg(runTimes)),
    avgQueueTimeMs: Math.round(avg(queueTimes)),
    maxQueueTimeMs: queueTimes.length ? Math.max(...queueTimes) : 0,
    criticalPathMs: criticalPathMs(tasks),
    retryCount,
    failureRate: tasks.length ? failed / tasks.length : 0,
    parallelism: Math.max(running, 1),
    estimatedCostUsd: state.metrics?.estimatedCostUsd ?? tasks.reduce((s, t) => s + t.estimatedCostUsd, 0),
    sectionTasks: tasks.filter((t) => t.kind === "section").length,
    mergeTasks: tasks.filter((t) => t.kind !== "section").length,
    phase: EXECUTION_PHASE,
  };
}

export function refreshMetrics(state: ExecutionState): void {
  state.metrics = collectExecutionMetrics(state);
}
