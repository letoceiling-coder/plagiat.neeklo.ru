// @ts-nocheck
import type { ExecutionTaskRecord, ExecutionValidationIssue, ExecutionValidationReport } from "../shared/types/execution.types";
import {
  detectBrokenDependencies,
  detectCycles,
  findUnreachableTasks,
} from "./dependency-resolver";

export function validateExecutionDag(tasks: ExecutionTaskRecord[]): ExecutionValidationReport {
  const errors: ExecutionValidationIssue[] = [];
  const warnings: ExecutionValidationIssue[] = [];
  const checkedAt = new Date().toISOString();

  const broken = detectBrokenDependencies(tasks);
  for (const b of broken) {
    errors.push({ code: "BROKEN_DEPENDENCY", message: b, severity: "error" });
  }

  const cycles = detectCycles(tasks);
  for (const cycle of cycles) {
    errors.push({
      code: "DAG_CYCLE",
      message: `Cycle detected: ${cycle.join(" -> ")}`,
      severity: "error",
    });
  }

  const unreachable = findUnreachableTasks(tasks);
  for (const id of unreachable) {
    warnings.push({
      code: "UNREACHABLE_TASK",
      message: `Task ${id} unreachable from roots`,
      severity: "warning",
    });
  }

  const chapterMerges = tasks.filter((t) => t.kind === "chapter_merge");
  const chapters = new Set(
    tasks.filter((t) => t.kind === "section").map((t) => t.chapterNum).filter((c): c is number => c != null)
  );
  if (chapterMerges.length !== chapters.size) {
    warnings.push({
      code: "MERGE_COUNT_MISMATCH",
      message: `Chapter merges=${chapterMerges.length}, chapters=${chapters.size}`,
      severity: "warning",
    });
  }

  const projectMerges = tasks.filter((t) => t.kind === "project_merge");
  if (projectMerges.length > 1) {
    errors.push({
      code: "EXTRA_PROJECT_MERGE",
      message: `Multiple project merge tasks: ${projectMerges.length}`,
      severity: "error",
    });
  }

  return { ok: errors.length === 0, errors, warnings, checkedAt };
}
