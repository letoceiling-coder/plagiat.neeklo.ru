// @ts-nocheck
import type { ExecutionTaskRecord, TaskExecutionState } from "../shared/types/execution.types";
import { TERMINAL_TASK_STATES } from "./execution-constants";

export function isDependencyMet(task: ExecutionTaskRecord, tasks: ExecutionTaskRecord[]): boolean {
  if (!task.dependencies.length) return true;
  const byId = new Map(tasks.map((t) => [t.id, t]));
  return task.dependencies.every((depId) => {
    const dep = byId.get(depId);
    if (!dep) return false;
    return isSuccessState(dep.state);
  });
}

export function isSuccessState(state: TaskExecutionState): boolean {
  return state === "Completed" || state === "Merged" || state === "Finished";
}

export function resolveReadyTasks(tasks: ExecutionTaskRecord[]): ExecutionTaskRecord[] {
  return tasks.filter(
    (t) =>
      (t.state === "Queued" || t.state === "Ready") &&
      isDependencyMet(t, tasks) &&
      (!t.nextRetryAt || new Date(t.nextRetryAt).getTime() <= Date.now())
  );
}

export function resolveWaitingTasks(tasks: ExecutionTaskRecord[]): ExecutionTaskRecord[] {
  return tasks.filter((t) => t.state === "Queued" && !isDependencyMet(t, tasks));
}

export function detectBrokenDependencies(tasks: ExecutionTaskRecord[]): string[] {
  const ids = new Set(tasks.map((t) => t.id));
  const broken: string[] = [];
  for (const t of tasks) {
    for (const dep of t.dependencies) {
      if (!ids.has(dep)) broken.push(`${t.id} -> ${dep}`);
    }
  }
  return broken;
}

export function detectCycles(tasks: ExecutionTaskRecord[]): string[][] {
  const graph = new Map<string, string[]>();
  for (const t of tasks) graph.set(t.id, [...t.dependencies]);

  const cycles: string[][] = [];
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const stack: string[] = [];

  function dfs(node: string): void {
    if (visited.has(node)) return;
    if (visiting.has(node)) {
      const idx = stack.indexOf(node);
      if (idx >= 0) cycles.push(stack.slice(idx).concat(node));
      return;
    }
    visiting.add(node);
    stack.push(node);
    for (const dep of graph.get(node) ?? []) dfs(dep);
    stack.pop();
    visiting.delete(node);
    visited.add(node);
  }

  for (const t of tasks) dfs(t.id);
  return cycles;
}

export function findUnreachableTasks(tasks: ExecutionTaskRecord[]): string[] {
  const dependents = new Map<string, string[]>();
  for (const t of tasks) {
    for (const dep of t.dependencies) {
      const list = dependents.get(dep) ?? [];
      list.push(t.id);
      dependents.set(dep, list);
    }
  }

  const roots = tasks.filter((t) => t.dependencies.length === 0).map((t) => t.id);
  const reachable = new Set<string>();
  const queue = [...roots];
  while (queue.length) {
    const id = queue.shift()!;
    if (reachable.has(id)) continue;
    reachable.add(id);
    for (const next of dependents.get(id) ?? []) queue.push(next);
  }

  return tasks.filter((t) => !reachable.has(t.id)).map((t) => t.id);
}

export function isTaskTerminal(state: TaskExecutionState): boolean {
  return TERMINAL_TASK_STATES.has(state);
}

export function criticalPathMs(tasks: ExecutionTaskRecord[]): number {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const memo = new Map<string, number>();

  function longest(id: string, seen: Set<string>): number {
    if (memo.has(id)) return memo.get(id)!;
    if (seen.has(id)) return 0;
    seen.add(id);
    const task = byId.get(id);
    if (!task) return 0;
    const self = task.estimatedTimeMs + (task.runTimeMs ?? 0);
    if (!task.dependencies.length) {
      memo.set(id, self);
      return self;
    }
    let maxDep = 0;
    for (const dep of task.dependencies) {
      maxDep = Math.max(maxDep, longest(dep, new Set(seen)));
    }
    const total = maxDep + self;
    memo.set(id, total);
    return total;
  }

  let max = 0;
  for (const t of tasks) max = Math.max(max, longest(t.id, new Set()));
  return max;
}
