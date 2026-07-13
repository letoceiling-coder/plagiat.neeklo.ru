// @ts-nocheck
import type { GenerationDAG, GenerationTask } from "../shared/types/generation-intelligence.types";
import type { ExecutionDagView, ExecutionTaskRecord } from "../shared/types/execution.types";
import { criticalPathMs } from "./dependency-resolver";

export function buildExecutionDagView(
  tasks: ExecutionTaskRecord[],
  generationDag: GenerationDAG | null
): ExecutionDagView {
  const nodes = tasks.map((t) => ({
    id: t.id,
    taskId: t.generationTaskId ?? t.id,
    label: t.label,
    kind: t.kind,
    state: t.state,
    parallelGroup: t.parallelGroup,
  }));

  const edges: ExecutionDagView["edges"] = [];
  for (const t of tasks) {
    for (const dep of t.dependencies) {
      edges.push({ from: dep, to: t.id, kind: "dependency" });
    }
  }

  if (generationDag) {
    for (const e of generationDag.edges) {
      if (e.kind === "merge") {
        const fromTask = tasks.find((x) => x.id === e.from || x.generationTaskId === e.from);
        const toTask = tasks.find((x) => x.id === e.to || x.generationTaskId === e.to);
        if (fromTask && toTask) {
          edges.push({ from: fromTask.id, to: toTask.id, kind: "merge" });
        }
      }
    }
  }

  const waves = new Set(tasks.map((t) => t.parallelGroup)).size;

  return {
    nodes,
    edges,
    parallelWaves: waves,
    criticalPathMs: criticalPathMs(tasks),
  };
}

export function initSectionTasksFromGeneration(generationTasks: GenerationTask[]): ExecutionTaskRecord[] {
  return generationTasks.map((gt) => ({
    id: gt.id,
    kind: "section" as const,
    generationTaskId: gt.id,
    chapterNum: gt.writingPackage.chapterNum ?? null,
    label: gt.writingPackage.sectionMemory.title.slice(0, 80),
    state: "Created" as const,
    dependencies: [...gt.dependencies],
    priority: gt.priority,
    parallelGroup: gt.parallelGroup,
    targetModel: gt.targetModel,
    estimatedCostUsd: gt.estimatedCostUsd,
    estimatedTimeMs: gt.estimatedTimeMs,
    retryCount: 0,
    maxRetries: gt.retryPolicy.maxRetries,
    retryPolicyBackoffMs: gt.retryPolicy.backoffMs,
    queuedAt: null,
    startedAt: null,
    finishedAt: null,
    queueTimeMs: null,
    runTimeMs: null,
    stubResult: null,
    error: null,
    nextRetryAt: null,
    sourceTask: gt,
  }));
}

export function buildMergeTasks(sectionTasks: ExecutionTaskRecord[]): ExecutionTaskRecord[] {
  const chapters = [...new Set(sectionTasks.map((t) => t.chapterNum).filter((c): c is number => c != null))].sort(
    (a, b) => a - b
  );

  const chapterMerges: ExecutionTaskRecord[] = chapters.map((chapterNum) => {
    const deps = sectionTasks.filter((t) => t.chapterNum === chapterNum).map((t) => t.id);
    return {
      id: `exec-merge-ch-${chapterNum}`,
      kind: "chapter_merge" as const,
      generationTaskId: null,
      chapterNum,
      label: `Chapter ${chapterNum} Merge (stub)`,
      state: "Created" as const,
      dependencies: deps,
      priority: 100 + chapterNum,
      parallelGroup: 900 + chapterNum,
      targetModel: "stub-merge",
      estimatedCostUsd: 0,
      estimatedTimeMs: 200,
      retryCount: 0,
      maxRetries: 2,
      retryPolicyBackoffMs: 1000,
      queuedAt: null,
      startedAt: null,
      finishedAt: null,
      queueTimeMs: null,
      runTimeMs: null,
      stubResult: null,
      error: null,
      nextRetryAt: null,
      sourceTask: null,
    };
  });

  const projectMerge: ExecutionTaskRecord = {
    id: "exec-merge-project",
    kind: "project_merge" as const,
    generationTaskId: null,
    chapterNum: null,
    label: "Project Merge (stub)",
    state: "Created" as const,
    dependencies: chapterMerges.map((m) => m.id),
    priority: 999,
    parallelGroup: 999,
    targetModel: "stub-merge",
    estimatedCostUsd: 0,
    estimatedTimeMs: 300,
    retryCount: 0,
    maxRetries: 2,
    retryPolicyBackoffMs: 1000,
    queuedAt: null,
    startedAt: null,
    finishedAt: null,
    queueTimeMs: null,
    runTimeMs: null,
    stubResult: null,
    error: null,
    nextRetryAt: null,
    sourceTask: null,
  };

  return [...chapterMerges, projectMerge];
}
