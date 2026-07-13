// @ts-nocheck
import type { RecoveryTestResult } from "../../shared/types/production-validation.types";
import { createInitialPipelineState } from "../../pipeline/progress-tracker";
import { PIPELINE_STAGE_ORDER } from "../../pipeline/pipeline.constants";

export async function runRecoveryTest(): Promise<RecoveryTestResult> {
  const started = Date.now();
  let checkpointModuleOk = false;
  let resumePathOk = false;
  let statePersistenceOk = false;

  try {
    const state = createInitialPipelineState("recovery-test", "Recovery validation");
    checkpointModuleOk = Boolean(state.runId && state.stages.length === PIPELINE_STAGE_ORDER.length);

    state.checkpoint = {
      lastCompletedStage: "writer",
      savedAt: new Date().toISOString(),
      runId: state.runId,
    };
    state.status = "running";
    const serialized = JSON.stringify(state);
    const restored = JSON.parse(serialized) as typeof state;
    statePersistenceOk =
      restored.checkpoint?.lastCompletedStage === "writer" &&
      restored.stages.length === PIPELINE_STAGE_ORDER.length;

    const stageIds = PIPELINE_STAGE_ORDER.map((s) => s.id);
    const writerIdx = stageIds.indexOf("writer");
    const nextStage = stageIds[writerIdx + 1];
    resumePathOk = Boolean(nextStage);
  } catch {
    /* flags stay false */
  }

  const ok = checkpointModuleOk && resumePathOk && statePersistenceOk;
  return {
    checkpointModuleOk,
    resumePathOk,
    statePersistenceOk,
    message: ok
      ? "Checkpoint state serializes; resume would continue after writer"
      : "Recovery path incomplete",
    durationMs: Date.now() - started,
  };
}
