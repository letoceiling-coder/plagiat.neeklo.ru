// @ts-nocheck
import type { ExecutionLogEntry, ExecutionTaskRecord } from "../shared/types/execution.types";
import { transitionTask } from "./execution-state-machine";

export interface RetryEvent {
  taskId: string;
  attempt: number;
  delayMs: number;
  at: string;
  reason: string;
}

export function computeBackoffMs(baseMs: number, attempt: number): number {
  return baseMs * Math.pow(2, attempt);
}

export function scheduleRetry(
  task: ExecutionTaskRecord,
  reason: string,
  appendLog: (entry: Omit<ExecutionLogEntry, "id" | "at">) => void
): RetryEvent | null {
  if (task.retryCount >= task.maxRetries) return null;

  task.retryCount += 1;
  const delayMs = computeBackoffMs(task.retryPolicyBackoffMs, task.retryCount - 1);
  const at = new Date().toISOString();
  task.state = transitionTask("Failed", "Retrying");
  task.nextRetryAt = new Date(Date.now() + delayMs).toISOString();
  task.error = reason;

  appendLog({
    action: "Retry",
    taskId: task.id,
    message: `Retry ${task.retryCount}/${task.maxRetries} in ${delayMs}ms`,
    meta: { delayMs, reason },
  });

  return { taskId: task.id, attempt: task.retryCount, delayMs, at, reason };
}

export function canRetry(task: ExecutionTaskRecord): boolean {
  return task.retryCount < task.maxRetries;
}
