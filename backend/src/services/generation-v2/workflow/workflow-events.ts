// @ts-nocheck
import type { WorkflowEventPayload } from "../shared/types";

export type WorkflowEventType =
  | "workflow.started"
  | "workflow.paused"
  | "workflow.resumed"
  | "workflow.completed"
  | "workflow.failed"
  | "node.started"
  | "node.completed"
  | "node.failed";

export interface WorkflowEvent {
  type: WorkflowEventType;
  projectId: string;
  payload: Record<string, unknown>;
  at: string;
}

export class WorkflowEvents {
  /** TODO(Phase 1): publish to Event Bus + persist GenerationV2Event. */
  async emit(_event: WorkflowEvent): Promise<void> {
    throw new Error("Not implemented");
  }

  /** Build SSE payload stub per API_V2 contract. */
  buildSsePayload(input: Partial<WorkflowEventPayload> & { id: string }): WorkflowEventPayload {
    return {
      id: input.id,
      status: input.status ?? "draft",
      progress: input.progress ?? 0,
      workflowState: input.workflowState ?? "draft",
      lastEvent: input.lastEvent ?? null,
      scoreAp: input.scoreAp ?? null,
      errorText: input.errorText ?? null,
      hasDocx: input.hasDocx ?? false,
      hasPdf: input.hasPdf ?? false,
      usage: input.usage ?? { tokensIn: 0, tokensOut: 0, costUsd: 0 },
      timing: input.timing ?? {},
    };
  }
}

export const workflowEvents = new WorkflowEvents();
