// @ts-nocheck
import { WORKFLOW_ID, WORKFLOW_VERSION } from "../shared/constants";
import type { WorkflowDefinition } from "../shared/types";

const PLACEHOLDER_WORKFLOW: WorkflowDefinition = {
  id: WORKFLOW_ID,
  version: WORKFLOW_VERSION,
  nodes: [],
  edges: [],
};

export class WorkflowRegistry {
  private workflows = new Map<string, WorkflowDefinition>();

  constructor() {
    this.register(PLACEHOLDER_WORKFLOW);
  }

  register(definition: WorkflowDefinition): void {
    this.workflows.set(`${definition.id}@${definition.version}`, definition);
  }

  get(workflowId: string, version: string): WorkflowDefinition {
    const key = `${workflowId}@${version}`;
    const wf = this.workflows.get(key);
    if (!wf) throw new Error(`Workflow not registered: ${key}`);
    return wf;
  }

  list(): WorkflowDefinition[] {
    return [...this.workflows.values()];
  }
}

export const workflowRegistry = new WorkflowRegistry();
