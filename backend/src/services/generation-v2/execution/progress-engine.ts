// @ts-nocheck
import type { ExecutionProgress, ExecutionState, ExecutionTaskRecord } from "../shared/types/execution.types";
import { criticalPathMs } from "./dependency-resolver";

function countTerminal(tasks: ExecutionTaskRecord[]): number {
  return tasks.filter((t) =>
    ["Completed", "Merged", "Finished", "Cancelled"].includes(t.state)
  ).length;
}

export function computeProgress(state: ExecutionState): ExecutionProgress {
  const { tasks } = state;
  const total = tasks.length || 1;
  const completed = countTerminal(tasks);
  const running = tasks.filter((t) => t.state === "Running" || t.state === "Retrying").length;
  const queued = tasks.filter((t) =>
    ["Queued", "Ready", "WaitingDependencies", "Created"].includes(t.state)
  ).length;
  const failed = tasks.filter((t) => t.state === "Failed").length;

  const remaining = tasks.filter(
    (t) => !["Completed", "Merged", "Finished", "Cancelled", "Failed"].includes(t.state)
  );
  const etaMs = remaining.reduce((sum, t) => sum + t.estimatedTimeMs, 0);
  const critPath = criticalPathMs(tasks);

  return {
    percentComplete: Math.round((completed / total) * 100),
    tasksCompleted: completed,
    tasksRunning: running,
    tasksQueued: queued,
    tasksFailed: failed,
    tasksTotal: total,
    etaMs,
    criticalPathMs: critPath,
  };
}

export function refreshProgress(state: ExecutionState): void {
  state.progress = computeProgress(state);
}
