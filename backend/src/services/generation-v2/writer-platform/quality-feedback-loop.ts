// @ts-nocheck
import type { QualityFeedbackLoopSpec } from "../shared/types/writer-platform.types";
import { MAX_REVISION_CYCLES, WRITER_PLATFORM_PHASE } from "./writer-platform.constants";

/**
 * Quality Feedback Loop architecture (no text generation).
 *
 * Writer → Reviewer → Quality → [FAIL] → Writer Retry → Reviewer → Quality → [PASS] → Approved
 */
export const QUALITY_FEEDBACK_LOOP: QualityFeedbackLoopSpec = {
  maxRevisionCycles: MAX_REVISION_CYCLES,
  steps: [
    { from: "writer", to: "reviewer", on: "pass" },
    { from: "reviewer", to: "quality_gate", on: "pass" },
    { from: "quality_gate", to: "writer", on: "fail" },
    { from: "quality_gate", to: "approved", on: "pass" },
    { from: "writer", to: "reviewer", on: "pass" },
  ],
  phase: WRITER_PLATFORM_PHASE,
};

export function shouldTriggerRevision(cycle: number, qualityPassed: boolean): boolean {
  return !qualityPassed && cycle < MAX_REVISION_CYCLES;
}

export function revisionTargetAgent(): "writer" {
  return "writer";
}
