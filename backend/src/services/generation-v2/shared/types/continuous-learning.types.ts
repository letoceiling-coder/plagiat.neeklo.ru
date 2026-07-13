// @ts-nocheck
/** Sprint — Continuous Learning types (additive, no contract changes). */

export const CONTINUOUS_LEARNING_PHASE = "5A" as const;

export interface GenerationLearningRecord {
  id: string;
  projectId: string;
  topic: string;
  recordedAt: string;
  prompt: { version: string; tag: string; experimentId?: string; variant?: string };
  model: { writerModel: string; primaryModel: string; modelsUsed: string[] };
  costUsd: number;
  latencyMs: number;
  sourcesCount: number;
  claimsCount: number;
  evidenceCount: number;
  qualityScore: number | null;
  antiplagiatScore: number | null;
  userFeedback: UserFeedback | null;
  compositeScore: number;
  inKnowledgeBase: boolean;
}

export interface UserFeedback {
  rating: number;
  comment?: string;
  submittedAt: string;
}

export interface PromptExperiment {
  id: string;
  name: string;
  promptA: string;
  promptB: string;
  status: "active" | "completed" | "draft";
  createdAt: string;
  outcomesA: number;
  outcomesB: number;
  winsA: number;
  winsB: number;
}

export interface AbTestAssignment {
  experimentId: string;
  projectId: string;
  variant: "A" | "B";
  assignedAt: string;
}

export interface RankingEntry {
  id: string;
  label: string;
  score: number;
  samples: number;
  avgCostUsd: number;
  avgQuality: number;
  avgLatencyMs: number;
}

export interface TopicStatistics {
  topic: string;
  generations: number;
  avgCostUsd: number;
  avgLatencyMs: number;
  avgQuality: number | null;
  avgSources: number;
  successRate: number;
}

export interface TrendPoint {
  date: string;
  value: number;
  count: number;
}

export interface RegressionDashboardData {
  phase: typeof CONTINUOUS_LEARNING_PHASE;
  qualityTrend: TrendPoint[];
  costTrend: TrendPoint[];
  regressionDeltaQuality: number | null;
  regressionDeltaCost: number | null;
  recordsTotal: number;
}

export interface KnowledgeBaseEntry {
  rank: number;
  record: GenerationLearningRecord;
}

export interface ContinuousLearningOverview {
  phase: typeof CONTINUOUS_LEARNING_PHASE;
  recordsTotal: number;
  knowledgeBaseSize: number;
  activeExperiments: number;
  avgQuality: number | null;
  avgCostUsd: number;
  lastRecordedAt: string | null;
}

export interface ContinuousLearningDashboards {
  regression: RegressionDashboardData;
  promptRanking: RankingEntry[];
  modelRanking: RankingEntry[];
  sourceRanking: RankingEntry[];
  topicStatistics: TopicStatistics[];
  qualityTrend: TrendPoint[];
  costTrend: TrendPoint[];
}
