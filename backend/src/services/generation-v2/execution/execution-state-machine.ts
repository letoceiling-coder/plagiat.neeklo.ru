// @ts-nocheck
import type { TaskExecutionState } from "../shared/types/execution.types";

const TRANSITIONS: Record<TaskExecutionState, TaskExecutionState[]> = {
  Created: ["Queued", "Cancelled"],
  Queued: ["WaitingDependencies", "Ready", "Cancelled"],
  WaitingDependencies: ["Ready", "Cancelled"],
  Ready: ["Running", "Cancelled"],
  Running: ["Completed", "Merged", "Finished", "Failed", "Cancelled"],
  Completed: [],
  Failed: ["Retrying", "Cancelled"],
  Retrying: ["Queued", "Cancelled"],
  Cancelled: [],
  Merged: [],
  Finished: [],
};

export function canTransition(from: TaskExecutionState, to: TaskExecutionState): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

export function transitionTask(
  current: TaskExecutionState,
  next: TaskExecutionState
): TaskExecutionState {
  if (!canTransition(current, next)) {
    throw new Error(`Invalid task transition ${current} -> ${next}`);
  }
  return next;
}

export function successStateForKind(kind: "section" | "chapter_merge" | "project_merge"): TaskExecutionState {
  if (kind === "section") return "Completed";
  if (kind === "chapter_merge") return "Merged";
  return "Finished";
}
