// @ts-nocheck
export const ADAPTIVE_OPTIMIZATION_PHASE = "5B" as const;
export const OPTIMIZATION_DATA_DIR = "data/adaptive-optimization";
export const GOLDEN_SIMULATION_CASES = 100;
export const MAX_COST_INCREASE_PERCENT = 5;
export const DEFAULT_TOKEN_BUDGET = 8000;

export const DIMENSION_LABELS: Record<string, string> = {
  prompt: "Prompt",
  model: "Model",
  token_budget: "Token Budget",
  length_planner: "Length Planner",
  context_compression: "Context Compression",
  citation_strategy: "Citation Strategy",
  terminology_strategy: "Terminology Strategy",
  academic_style_strategy: "Academic Style Strategy",
};
