// @ts-nocheck
import type { GenerationTask, GenerationValidationIssue, GenerationValidationReport } from "../shared/types/generation-intelligence.types";

const REQUIRED_FIELDS: Array<keyof GenerationTask> = [
  "writingPackage",
  "targetModel",
  "promptVersion",
  "tokenBudget",
  "expectedLength",
  "retryPolicy",
  "mergePolicy",
  "priority",
  "dependencies",
  "estimatedCostUsd",
  "estimatedTimeMs",
];

export function validateGenerationTasks(tasks: GenerationTask[]): GenerationValidationReport {
  const errors: GenerationValidationIssue[] = [];
  const warnings: GenerationValidationIssue[] = [];
  const taskIds = new Set(tasks.map((t) => t.id));

  for (const task of tasks) {
    for (const field of REQUIRED_FIELDS) {
      const val = task[field];
      if (val == null) {
        errors.push({
          code: "gen.task.missing_field",
          message: `Task missing ${field}`,
          severity: "error",
          taskId: task.id,
        });
      }
    }

    for (const dep of task.dependencies) {
      if (!taskIds.has(dep)) {
        errors.push({
          code: "gen.task.invalid_dependency",
          message: `Unknown dependency ${dep}`,
          severity: "error",
          taskId: task.id,
        });
      }
    }

    if (task.expectedLength < 100 && task.writingPackage.kind === "section") {
      warnings.push({
        code: "gen.task.short_length",
        message: `Expected length ${task.expectedLength} words may be low`,
        severity: "warning",
        taskId: task.id,
      });
    }

    if (!task.humanizerStrategy.enabled && task.writingPackage.kind === "section") {
      warnings.push({
        code: "gen.humanizer.disabled",
        message: "Humanizer disabled for section",
        severity: "warning",
        taskId: task.id,
      });
    }
  }

  if (tasks.length === 0) {
    errors.push({ code: "gen.tasks.empty", message: "No generation tasks", severity: "error" });
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    tasksValidated: tasks.length,
    checkedAt: new Date().toISOString(),
  };
}
