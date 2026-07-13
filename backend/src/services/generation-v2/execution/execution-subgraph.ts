// @ts-nocheck
/** Phase 2D subgraph — execution init only (run via API). Does not alter 2A–2C handlers. */
import { getOrInitExecutionState } from "./execution-handler";

export async function runExecutionInitSubgraphPhase2D(projectId: string): Promise<void> {
  await getOrInitExecutionState(projectId);
}
