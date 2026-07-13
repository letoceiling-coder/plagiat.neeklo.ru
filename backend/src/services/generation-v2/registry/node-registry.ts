// @ts-nocheck
import { WorkflowNode } from "../workflow/workflow-node";
import type { WorkflowNodeDefinition } from "../shared/types";

export class NodeRegistry {
  private nodes = new Map<string, WorkflowNode>();

  register(definition: WorkflowNodeDefinition): void {
    this.nodes.set(definition.id, new WorkflowNode(definition));
  }

  get(nodeId: string): WorkflowNode | undefined {
    return this.nodes.get(nodeId);
  }

  list(): WorkflowNodeDefinition[] {
    return [...this.nodes.values()].map((n) => n.definition);
  }
}

export const nodeRegistry = new NodeRegistry();
