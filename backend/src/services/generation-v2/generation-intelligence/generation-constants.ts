// @ts-nocheck
import { env } from "../../../config/env";

export const PROMPT_VERSION = "writer-input@2C.1";
export const PROJECT_COST_CAP_USD = 8.0;
export const PROJECT_TOKEN_CAP = 2_000_000;

export const MODEL_COST_PER_CALL: Record<string, number> = {
  write: 0.08,
  plan: 0.025,
  classify: 0.004,
  audit: 0.005,
};

export const MODEL_INPUT_TOKENS: Record<string, number> = {
  write: 16000,
  plan: 12000,
  classify: 8000,
  audit: 8000,
};

export const BASE_TIME_MS: Record<string, number> = {
  write: 48000,
  plan: 35000,
  classify: 15000,
  audit: 20000,
};

export const DEFAULT_RETRY_POLICY = {
  maxRetries: env.genMaxRetries,
  backoffMs: 5000,
  retryOn: ["validation_fail", "token_overflow"] as const,
};

export const DEFAULT_MERGE_POLICY = {
  strategy: "sequential_concat" as const,
  chapterMerge: "section_order" as const,
  dedupeCitations: true,
  preserveSectionBoundaries: true,
};

export const DEFAULT_HUMANIZER: import("../shared/types/generation-intelligence.types").HumanizerStrategy = {
  enabled: true,
  passCount: 1,
  techniques: ["synonym_variation", "sentence_split", "connector_diversity"],
  targetHumanScore: 0.72,
};

export const DEFAULT_ANTI_AI: import("../shared/types/generation-intelligence.types").AntiAiStrategy = {
  enabled: true,
  rules: ["citation_density", "terminology_consistency", "structural_variation", "source_anchoring"],
  minCitationPerSection: 2,
  avoidGenericPhrases: true,
};

export const MODEL_PROFILE = {
  write: env.genModelWrite,
  plan: env.genModelPlan,
  classify: env.genModelClassify,
  audit: env.genModelAudit,
} as const;

export type ModelProfile = keyof typeof MODEL_PROFILE;
