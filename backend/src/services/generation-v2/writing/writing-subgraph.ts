// @ts-nocheck
import { runWritingPreparationPhase2B } from "./writing-handler";

/** Phase 2B: Writing preparation (packages, no LLM writer). */
export async function runWritingPreparationSubgraphPhase2B(projectId: string): Promise<void> {
  await runWritingPreparationPhase2B(projectId);
}
