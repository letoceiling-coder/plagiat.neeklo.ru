// @ts-nocheck
import type { ExecutionTaskRecord } from "../shared/types/execution.types";
import { transitionTask } from "./execution-state-machine";
import { queueAllCreatedTasks } from "./task-scheduler";

/** Re-queue a single failed task without restarting the whole DAG. */
export function recoverFailedTask(task: ExecutionTaskRecord): void {
  if (task.state !== "Failed") return;
  task.state = transitionTask("Failed", "Retrying");
  task.nextRetryAt = new Date().toISOString();
  task.error = null;
}

export function resetTaskForManualRetry(task: ExecutionTaskRecord): void {
  task.state = "Queued";
  task.startedAt = null;
  task.finishedAt = null;
  task.runTimeMs = null;
  task.queueTimeMs = null;
  task.stubResult = null;
  task.error = null;
  task.nextRetryAt = null;
  task.queuedAt = new Date().toISOString();
}

export function initFreshExecutionTasks(sectionTasks: ExecutionTaskRecord[], mergeTasks: ExecutionTaskRecord[]): ExecutionTaskRecord[] {
  const all = [...sectionTasks, ...mergeTasks];
  queueAllCreatedTasks(all);
  return all;
}
