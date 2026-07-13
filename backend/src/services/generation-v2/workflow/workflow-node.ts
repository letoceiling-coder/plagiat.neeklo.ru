// @ts-nocheck
import type { WorkflowNodeDefinition } from "../shared/types";

export class WorkflowNode {
  constructor(readonly definition: WorkflowNodeDefinition) {}

  get id(): string {
    return this.definition.id;
  }

  /** TODO(Phase 1): execute node handler via Agent Registry. */
  async execute(_input: Record<string, unknown>): Promise<Record<string, unknown>> {
    throw new Error("Not implemented");
  }
}
