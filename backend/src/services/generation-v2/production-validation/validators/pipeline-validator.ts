// @ts-nocheck
import type { ValidatorResult } from "../../shared/types/production-validation.types";
import { PIPELINE_STAGE_ORDER } from "../../pipeline/pipeline.constants";
import { createInitialPipelineState } from "../../pipeline/progress-tracker";

export async function validatePipeline(): Promise<ValidatorResult> {
  const started = Date.now();
  const errors: string[] = [];

  if (PIPELINE_STAGE_ORDER.length < 10) {
    errors.push(`Expected ≥10 stages, got ${PIPELINE_STAGE_ORDER.length}`);
  }

  const state = createInitialPipelineState("validation-probe", "Production validation probe");
  if (!state.runId || !state.stages?.length) {
    errors.push("createInitialPipelineState invalid");
  }

  const stageIds = PIPELINE_STAGE_ORDER.map((s) => s.id);
  const requiredStages = ["writer", "docx_export", "document_validation"];
  for (const stage of requiredStages) {
    if (!stageIds.includes(stage as (typeof stageIds)[number])) {
      errors.push(`Missing stage: ${stage}`);
    }
  }

  return {
    id: "pipeline",
    name: "Pipeline Validator",
    status: errors.length === 0 ? "pass" : "fail",
    message: errors.length === 0 ? `${PIPELINE_STAGE_ORDER.length} pipeline stages verified` : errors.join("; "),
    durationMs: Date.now() - started,
    details: { stageCount: PIPELINE_STAGE_ORDER.length, stages: PIPELINE_STAGE_ORDER },
  };
}
