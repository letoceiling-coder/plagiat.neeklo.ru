// @ts-nocheck
import type { GenerationTask } from "../shared/types/generation-intelligence.types";

export interface ParallelWave {
  group: number;
  taskIds: string[];
  estimatedMs: number;
}

export function planParallelWaves(tasks: GenerationTask[]): ParallelWave[] {
  const byGroup = new Map<number, GenerationTask[]>();
  for (const t of tasks) {
    const list = byGroup.get(t.parallelGroup) ?? [];
    list.push(t);
    byGroup.set(t.parallelGroup, list);
  }

  return [...byGroup.entries()]
    .sort(([a], [b]) => a - b)
    .map(([group, list]) => ({
      group,
      taskIds: list.map((t) => t.id),
      estimatedMs: Math.max(...list.map((t) => t.estimatedTimeMs)),
    }));
}

export function estimateParallelTotalMs(waves: ParallelWave[]): number {
  return waves.reduce((s, w) => s + w.estimatedMs, 0);
}

export function assignParallelGroups(tasks: GenerationTask[]): GenerationTask[] {
  const sorted = [...tasks].sort((a, b) => a.priority - b.priority);
  const taskIndex = new Map(sorted.map((t, i) => [t.id, i]));

  return sorted.map((task) => {
    if (task.dependencies.length === 0) {
      return { ...task, parallelGroup: 0 };
    }
    const depGroups = task.dependencies
      .map((d) => sorted.find((t) => t.id === d)?.parallelGroup ?? 0)
      .filter((g) => g >= 0);
    const maxDep = depGroups.length ? Math.max(...depGroups) : 0;
    const sameChapterDeps = task.dependencies.filter((d) => {
      const dep = sorted.find((t) => t.id === d);
      return dep?.writingPackage.chapterNum === task.writingPackage.chapterNum;
    });
    const group = sameChapterDeps.length === 0 && task.writingPackage.kind === "section"
      ? maxDep
      : maxDep + 1;
    return { ...task, parallelGroup: group, dagNodeId: task.dagNodeId || `node-${taskIndex.get(task.id)}` };
  });
}
