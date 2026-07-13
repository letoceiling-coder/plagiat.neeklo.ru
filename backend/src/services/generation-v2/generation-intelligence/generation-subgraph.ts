// @ts-nocheck
import { runGenerationIntelligencePhase2C } from "./generation-handler";

/** Phase 2C: Generation intelligence (tasks/DAG, no LLM). */
export async function runGenerationIntelligenceSubgraphPhase2C(projectId: string): Promise<void> {
  await runGenerationIntelligencePhase2C(projectId);
}
