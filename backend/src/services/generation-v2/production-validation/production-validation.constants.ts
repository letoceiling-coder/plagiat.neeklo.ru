// @ts-nocheck
import type { ScenarioId } from "../shared/types/production-validation.types";

export const PRODUCTION_VALIDATION_PHASE = "4B" as const;
export const VALIDATION_DATA_DIR = "data/production-validation";

export const SCENARIO_DEFINITIONS: Array<{ id: ScenarioId; label: string; topicCount: number; mode: "benchmark" | "load-simulation" }> = [
  { id: "topics-10", label: "10 topics", topicCount: 10, mode: "benchmark" },
  { id: "topics-50", label: "50 topics", topicCount: 50, mode: "benchmark" },
  { id: "topics-100", label: "100 topics", topicCount: 100, mode: "benchmark" },
  { id: "topics-1000", label: "1000 topics (load simulation)", topicCount: 1000, mode: "load-simulation" },
];

export const VALIDATOR_IDS = [
  "environment",
  "dependency",
  "database",
  "redis",
  "openrouter",
  "storage",
  "pipeline",
] as const;
