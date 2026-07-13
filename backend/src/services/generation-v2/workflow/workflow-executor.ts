// @ts-nocheck
import { WorkflowInstance } from "./workflow-instance";
import { workflowRegistry } from "./workflow-registry";
import { workflowCheckpoint } from "./workflow-checkpoint";
import { workflowResume } from "./workflow-resume";
import { workflowRetry } from "./workflow-retry";
import { workflowRollback } from "./workflow-rollback";
import { workflowEvents } from "./workflow-events";
import { WORKFLOW_ID, WORKFLOW_VERSION } from "../shared/constants";

import { runResearchSubgraphPhase1A } from "../research/research-subgraph";
import { runPlanningSubgraphPhase2A } from "../planner/planning-subgraph";
import { runWritingPreparationSubgraphPhase2B } from "../writing/writing-subgraph";
import { runGenerationIntelligenceSubgraphPhase2C } from "../generation-intelligence/generation-subgraph";
import { bootstrapAgents } from "../registry/bootstrap-agents";

export class WorkflowExecutor {
  /** Research + 2A planning + 2B writing prep + 2C gen intelligence (no LLM). */
  async execute(projectId: string): Promise<void> {
    bootstrapAgents();
    await runResearchSubgraphPhase1A(projectId);
    await runPlanningSubgraphPhase2A(projectId);
    await runWritingPreparationSubgraphPhase2B(projectId);
    await runGenerationIntelligenceSubgraphPhase2C(projectId);
  }

  createInstance(projectId: string, workflowInstanceId: string): WorkflowInstance {
    const def = workflowRegistry.get(WORKFLOW_ID, WORKFLOW_VERSION);
    return new WorkflowInstance(
      workflowInstanceId,
      projectId,
      def.id,
      def.version,
      "draft",
      {}
    );
  }

  readonly checkpoint = workflowCheckpoint;
  readonly resume = workflowResume;
  readonly retry = workflowRetry;
  readonly rollback = workflowRollback;
  readonly events = workflowEvents;
}

export const workflowExecutor = new WorkflowExecutor();
