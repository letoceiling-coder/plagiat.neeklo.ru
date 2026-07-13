// @ts-nocheck
import type { GenerationV2Status } from "@prisma/client";

export class WorkflowState {
  constructor(
    public status: GenerationV2Status,
    public progress: number,
    public nodeId: string | null = null,
    public metadata: Record<string, unknown> = {}
  ) {}

  transition(next: GenerationV2Status, progress?: number): WorkflowState {
    return new WorkflowState(next, progress ?? this.progress, this.nodeId, this.metadata);
  }
}
