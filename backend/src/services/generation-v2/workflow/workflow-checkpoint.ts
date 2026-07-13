// @ts-nocheck
import type { CheckpointBlob } from "../shared/types";

export class WorkflowCheckpoint {
  /** TODO(Phase 1): persist checkpoint to GenerationV2Checkpoint. */
  async save(_workflowInstanceId: string, _blob: CheckpointBlob): Promise<string> {
    throw new Error("Not implemented");
  }

  async load(_checkpointId: string): Promise<CheckpointBlob> {
    throw new Error("Not implemented");
  }

  async list(_workflowInstanceId: string): Promise<{ id: string; name: string; createdAt: string }[]> {
    throw new Error("Not implemented");
  }
}

export const workflowCheckpoint = new WorkflowCheckpoint();
