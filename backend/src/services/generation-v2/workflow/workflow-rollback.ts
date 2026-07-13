// @ts-nocheck
export class WorkflowRollback {
  /** TODO(Phase 1): rollback to previous checkpoint in rollbackStack. */
  async rollback(_projectId: string, _checkpointId?: string): Promise<void> {
    throw new Error("Not implemented");
  }
}

export const workflowRollback = new WorkflowRollback();
