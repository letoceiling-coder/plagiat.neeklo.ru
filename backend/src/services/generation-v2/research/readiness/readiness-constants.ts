// @ts-nocheck
export interface ResearchReadinessThresholds {
  /** Minimum overall score 0–100 to proceed to plan_ready. */
  readinessMin: number;
  chapterMin: number;
  taskCoverageMin: number;
  evidenceCoverageMin: number;
}

export const DEFAULT_READINESS_THRESHOLDS: ResearchReadinessThresholds = {
  readinessMin: 55,
  chapterMin: 40,
  taskCoverageMin: 0.5,
  evidenceCoverageMin: 0.45,
};

export const READINESS_WEIGHTS = {
  taskCoverage: 0.15,
  objectiveCoverage: 0.15,
  evidenceCoverage: 0.15,
  citationCoverage: 0.1,
  evidenceDiversity: 0.1,
  sourceBalance: 0.1,
  chapterReadiness: 0.15,
  researchCompleteness: 0.1,
} as const;

export const MAX_READINESS_RETRIES = 1;
