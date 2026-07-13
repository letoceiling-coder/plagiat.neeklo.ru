// @ts-nocheck
import type { ExecutionLogEntry, ExecutionTaskRecord } from "../shared/types/execution.types";

export function chapterSectionsComplete(
  chapterNum: number,
  tasks: ExecutionTaskRecord[]
): boolean {
  const sections = tasks.filter((t) => t.kind === "section" && t.chapterNum === chapterNum);
  return sections.length > 0 && sections.every((t) => t.state === "Completed");
}

export function allChapterMergesComplete(tasks: ExecutionTaskRecord[]): boolean {
  const merges = tasks.filter((t) => t.kind === "chapter_merge");
  return merges.length > 0 && merges.every((t) => t.state === "Merged");
}

export function notifyMergeReady(
  task: ExecutionTaskRecord,
  appendLog: (entry: Omit<ExecutionLogEntry, "id" | "at">) => void
): void {
  if (task.kind === "chapter_merge" || task.kind === "project_merge") {
    appendLog({
      action: "Merge",
      taskId: task.id,
      message: `${task.label} ready for stub merge`,
      meta: { kind: task.kind },
    });
  }
}
