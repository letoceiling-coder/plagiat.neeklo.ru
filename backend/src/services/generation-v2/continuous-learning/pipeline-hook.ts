// @ts-nocheck
import type { PipelineRunRequest, PipelineRunState } from "../shared/types/pipeline.types";
import { runEndToEndPipeline } from "../pipeline";
import { recordGenerationLearning } from "./generation-recorder";

/** Wrapper around pipeline — does not modify pipeline module internals. */
export async function runEndToEndPipelineWithLearning(input: PipelineRunRequest) {
  const result = await runEndToEndPipeline(input);
  if (result.pipeline.status === "completed") {
    try {
      await recordGenerationLearning(result.projectId, result.pipeline);
    } catch (e) {
      console.error(`[continuous-learning] record failed project=${result.projectId}`, e);
    }
  }
  return result;
}

export function scheduleLearningRecord(projectId: string, pipeline: PipelineRunState): void {
  if (pipeline.status !== "completed") return;
  void recordGenerationLearning(projectId, pipeline).catch((e) => {
    console.error(`[continuous-learning] background record failed project=${projectId}`, e);
  });
}
