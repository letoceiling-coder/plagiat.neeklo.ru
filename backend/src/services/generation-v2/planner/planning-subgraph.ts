// @ts-nocheck
import { runPlanningPhase2A } from "./planning-handler";

/** Phase 2A: Planning layer entry (outline + chapter/section plans). */
export async function runPlanningSubgraphPhase2A(projectId: string): Promise<void> {
  await runPlanningPhase2A(projectId);
}
