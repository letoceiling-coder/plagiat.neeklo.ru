// @ts-nocheck
import type { WriterInput } from "../shared/types/writer-platform.types";
import type { GenerationTask } from "../shared/types/generation-intelligence.types";
import type { WritingPackage } from "../shared/types/writing.types";
import { LLM_RUNTIME_PHASE } from "./llm-runtime.constants";

export interface LoadedContext {
  refs: string[];
  projectId: string | null;
  taskId: string | null;
  sectionTitle: string | null;
  chapterNum: number | null;
  phase: typeof LLM_RUNTIME_PHASE;
}

export function loadContext(params: {
  writerInput?: WriterInput;
  generationTask?: GenerationTask;
  writingPackage?: WritingPackage;
}): LoadedContext {
  const pkg = params.writingPackage ?? params.generationTask?.writingPackage;
  const wi = params.writerInput;
  const task = params.generationTask;

  const refs: string[] = [];
  if (wi?.writingPackageRef) refs.push(wi.writingPackageRef);
  if (task?.id) refs.push(`task:${task.id}`);
  if (pkg) refs.push(`pkg:ch${pkg.chapterNum}-sec${pkg.sectionNum}`);

  return {
    refs,
    projectId: wi?.projectId ?? task?.projectId ?? null,
    taskId: wi?.taskId ?? task?.id ?? null,
    sectionTitle: pkg?.sectionMemory?.title ?? null,
    chapterNum: pkg?.chapterNum ?? wi?.chapterNum ?? null,
    phase: LLM_RUNTIME_PHASE,
  };
}
