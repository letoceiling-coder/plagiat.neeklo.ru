// @ts-nocheck
export class WorkflowRetry {
  /** TODO(Phase 1): retry failed node with backoff policy. */
  async retryNode(_projectId: string, _nodeId: string): Promise<void> {
    throw new Error("Not implemented");
  }
}

export const workflowRetry = new WorkflowRetry();
