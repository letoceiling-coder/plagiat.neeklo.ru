// @ts-nocheck
export class WorkflowResume {
  /** TODO(Phase 1): resume workflow from last checkpoint or human gate. */
  async resume(_projectId: string, _options?: { fromCheckpoint?: string; targetNode?: string }): Promise<void> {
    throw new Error("Not implemented");
  }
}

export const workflowResume = new WorkflowResume();
