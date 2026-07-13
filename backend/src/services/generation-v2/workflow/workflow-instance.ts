// @ts-nocheck
import type { GenerationV2Status } from "@prisma/client";
import type { WorkflowContext, WorkflowDefinition } from "../shared/types";

export class WorkflowInstance {
  constructor(
    readonly id: string,
    readonly projectId: string,
    readonly workflowId: string,
    readonly workflowVersion: string,
    public currentState: GenerationV2Status,
    public stateJson: Record<string, unknown> = {}
  ) {}

  toContext(): WorkflowContext {
    return {
      projectId: this.projectId,
      workflowInstanceId: this.id,
      currentState: this.currentState,
      stateJson: this.stateJson,
    };
  }
}
