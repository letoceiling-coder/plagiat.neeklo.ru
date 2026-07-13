// @ts-nocheck
import type { GenerationTask } from "../shared/types/generation-intelligence.types";
import type { WritingPackage } from "../shared/types/writing.types";
import type { WriterInput } from "../shared/types/writer-platform.types";
import { WRITER_MVP_MODEL, WRITER_MVP_PROMPT_VERSION } from "./writer-mvp.constants";
import { planSectionLength } from "./length-planner";

export function buildWriterInputFromTask(
  projectId: string,
  task: GenerationTask,
  writingPackage: WritingPackage
): WriterInput {
  const lengthPlan = planSectionLength(writingPackage, undefined);
  return {
    taskId: task.id,
    projectId,
    sectionId: writingPackage.sectionId ?? writingPackage.sectionMemory.sectionId,
    chapterNum: writingPackage.chapterNum ?? task.writingPackage.chapterNum ?? 1,
    writingPackageRef: writingPackage.id,
    generationTaskRef: task.id,
    targetModelSlot: WRITER_MVP_MODEL,
    promptVersion: WRITER_MVP_PROMPT_VERSION,
    tokenBudgetCap: task.tokenBudget.maxOutput,
    expectedLengthWords: lengthPlan.targetWords,
    phase: "2E",
  };
}

export function pickSectionTask(
  tasks: GenerationTask[],
  opts?: { taskId?: string; sectionId?: string }
): GenerationTask {
  const sections = tasks.filter((t) => t.writingPackage.kind === "section");
  if (!sections.length) throw new Error("No section generation tasks — run generation intelligence (2C) first");

  if (opts?.taskId) {
    const t = sections.find((x) => x.id === opts.taskId);
    if (!t) throw new Error(`Section task not found: ${opts.taskId}`);
    return t;
  }

  if (opts?.sectionId) {
    const t = sections.find((x) => x.writingPackage.sectionId === opts.sectionId);
    if (!t) throw new Error(`Section task not found for sectionId: ${opts.sectionId}`);
    return t;
  }

  return sections.sort((a, b) => {
    const ca = a.writingPackage.chapterNum ?? 0;
    const cb = b.writingPackage.chapterNum ?? 0;
    if (ca !== cb) return ca - cb;
    return (a.writingPackage.sectionNum ?? 0) - (b.writingPackage.sectionNum ?? 0);
  })[0];
}

export function findWritingPackageForTask(
  task: GenerationTask,
  chapterPackages: Array<{ sections: WritingPackage[] }>
): WritingPackage {
  const pkg =
    chapterPackages.flatMap((ch) => ch.sections).find((s) => s.id === task.writingPackage.id) ??
    task.writingPackage;
  return pkg;
}
