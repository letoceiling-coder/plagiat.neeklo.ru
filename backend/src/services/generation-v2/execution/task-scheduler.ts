// @ts-nocheck
import type { ExecutionState, ExecutionTaskRecord } from "../shared/types/execution.types";
import { WORKER_POOL_SIZE } from "./execution-constants";
import { isDependencyMet, resolveReadyTasks, resolveWaitingTasks } from "./dependency-resolver";
import { transitionTask } from "./execution-state-machine";

export function refreshTaskReadiness(tasks: ExecutionTaskRecord[]): void {
  for (const t of tasks) {
    if (t.state === "Queued") {
      t.state = isDependencyMet(t, tasks) ? "Ready" : "WaitingDependencies";
    }
    if (t.state === "WaitingDependencies" && isDependencyMet(t, tasks)) {
      t.state = transitionTask("WaitingDependencies", "Ready");
    }
  }
}

export function queueAllCreatedTasks(tasks: ExecutionTaskRecord[]): void {
  const now = new Date().toISOString();
  for (const t of tasks) {
    if (t.state === "Created") {
      t.state = "Queued";
      t.queuedAt = now;
    }
  }
}

export function pickTasksToRun(state: ExecutionState, maxParallel = WORKER_POOL_SIZE): ExecutionTaskRecord[] {
  refreshTaskReadiness(state.tasks);
  const running = state.tasks.filter((t) => t.state === "Running").length;
  const slots = Math.max(0, maxParallel - running);
  if (slots === 0) return [];

  const ready = resolveReadyTasks(state.tasks)
    .filter((t) => t.state === "Ready")
    .sort((a, b) => a.priority - b.priority);

  return ready.slice(0, slots);
}

export function hasPendingRetry(state: ExecutionState): boolean {
  return state.tasks.some(
    (t) =>
      (t.state === "Retrying" || t.state === "Failed") &&
      t.nextRetryAt &&
      new Date(t.nextRetryAt).getTime() > Date.now()
  );
}

export function promoteRetries(state: ExecutionState): void {
  const now = Date.now();
  for (const t of state.tasks) {
    if (t.state === "Retrying" && t.nextRetryAt && new Date(t.nextRetryAt).getTime() <= now) {
      t.state = "Queued";
      t.queuedAt = new Date().toISOString();
    }
  }
}

export function isExecutionComplete(state: ExecutionState): boolean {
  const projectMerge = state.tasks.find((t) => t.kind === "project_merge");
  if (projectMerge?.state === "Finished") return true;
  return state.tasks.every((t) =>
    ["Completed", "Merged", "Finished", "Cancelled"].includes(t.state)
  );
}

export function hasCriticalFailure(state: ExecutionState): boolean {
  return state.tasks.some(
    (t) => t.state === "Failed" && t.retryCount >= t.maxRetries && t.kind === "section"
  );
}

export function countByState(tasks: ExecutionTaskRecord[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const t of tasks) {
    counts[t.state] = (counts[t.state] ?? 0) + 1;
  }
  return counts;
}

export { resolveReadyTasks, resolveWaitingTasks };
