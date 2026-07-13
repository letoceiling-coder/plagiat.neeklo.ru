// @ts-nocheck
import type { LLMRequest } from "../shared/types/llm-runtime.types";
import type { GenerationTask } from "../shared/types/generation-intelligence.types";
import type { WritingPackage } from "../shared/types/writing.types";
import type { WriterInput } from "../shared/types/writer-platform.types";
import { modelRegistry } from "./model-registry";
import { DEFAULT_TIMEOUT_MS, LLM_RUNTIME_PHASE } from "./llm-runtime.constants";

let seq = 0;

export function buildLLMRequest(params: {
  writerInput?: WriterInput;
  generationTask?: GenerationTask;
  writingPackage?: WritingPackage;
  modelId?: string;
  stream?: boolean;
}): LLMRequest {
  seq += 1;
  const task = params.generationTask;
  const wi = params.writerInput;
  const pkg = params.writingPackage ?? task?.writingPackage;
  const modelId = params.modelId ?? task?.targetModel ?? "stub-claude/sonnet";
  const model = modelRegistry.get(modelId);
  const providerId = model?.providerId ?? "stub-claude";

  let source: LLMRequest["metadata"]["source"] = "manual";
  if (wi) source = "writer_input";
  else if (task) source = "generation_task";
  else if (pkg) source = "writing_package";

  return {
    requestId: `llm-req-${Date.now()}-${seq}`,
    modelId,
    providerId,
    promptRef: wi?.promptVersion ?? task?.promptVersion ?? "prompt-contract@2E.1",
    contextRefs: [
      wi?.writingPackageRef,
      task?.id,
      pkg ? `wp-${pkg.chapterNum}-${pkg.sectionNum}` : undefined,
    ].filter((x): x is string => Boolean(x)),
    maxTokens: wi?.tokenBudgetCap ?? task?.tokenBudget?.maxOutput ?? pkg?.tokenBudget?.maxOutput ?? 4096,
    temperature: 0.4,
    stream: params.stream ?? false,
    toolsEnabled: model?.supportsTools ?? false,
    jsonMode: model?.supportsJson ?? false,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    metadata: {
      projectId: wi?.projectId ?? task?.projectId,
      taskId: wi?.taskId ?? task?.id,
      writingPackageRef: wi?.writingPackageRef,
      source,
    },
    phase: LLM_RUNTIME_PHASE,
  };
}
