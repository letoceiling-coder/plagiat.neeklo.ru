// @ts-nocheck
import type { GenerationIntelligenceResult, GenerationLoadContext } from "../shared/types/generation-intelligence.types";
import { buildGenerationTasks } from "./generation-planner";
import { buildGenerationDAG } from "./generation-dag";
import { validateGenerationTasks } from "./generation-validation";
import { buildGenerationMetrics } from "./generation-metrics";
import { PROJECT_COST_CAP_USD, PROJECT_TOKEN_CAP } from "./generation-constants";

/** In-memory generation intelligence pipeline (no LLM). */
export function runGenerationIntelligence(ctx: GenerationLoadContext): GenerationIntelligenceResult {
  const started = Date.now();
  const tasks = buildGenerationTasks(ctx);
  const dag = buildGenerationDAG(tasks);
  const validation = validateGenerationTasks(tasks);
  const metrics = buildGenerationMetrics(
    tasks,
    dag,
    validation,
    Date.now() - started,
    ctx.projectCostCapUsd,
    ctx.projectTokenCap
  );

  return { tasks, dag, metrics, validation };
}

export { PROJECT_COST_CAP_USD, PROJECT_TOKEN_CAP };
