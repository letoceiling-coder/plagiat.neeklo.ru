// @ts-nocheck
import type {
  ContinuousLearningDashboards,
  ContinuousLearningOverview,
  UserFeedback,
} from "../shared/types/continuous-learning.types";
import { CONTINUOUS_LEARNING_PHASE } from "./continuous-learning.constants";
import { getLearningRecord, listLearningRecords, updateLearningRecord } from "./learning-store";
import { getKnowledgeBase, refreshKnowledgeBase } from "./knowledge-base";
import { createPromptExperiment, listPromptExperiments } from "./prompt-experiments";
import { assignAbVariant } from "./ab-testing";
import { getPromptRanking, getModelRanking, getSourceRanking } from "./rankings/ranking-service";
import { getTopicStatistics, getQualityTrends, getCostTrends } from "./statistics/trends-service";
import { getRegressionDashboard } from "./dashboards/regression-dashboard";
import { recordGenerationLearning } from "./generation-recorder";
import { loadPipelineState } from "../pipeline/checkpoint-recovery";

export function getContinuousLearningOverview(): ContinuousLearningOverview {
  const records = listLearningRecords(500);
  const activeExperiments = listPromptExperiments().filter((e) => e.status === "active").length;
  const avgQuality =
    records.length
      ? Math.round((records.reduce((s, r) => s + (r.qualityScore ?? r.compositeScore), 0) / records.length) * 10) / 10
      : null;

  return {
    phase: CONTINUOUS_LEARNING_PHASE,
    recordsTotal: records.length,
    knowledgeBaseSize: getKnowledgeBase().length,
    activeExperiments,
    avgQuality,
    avgCostUsd: records.length
      ? Math.round((records.reduce((s, r) => s + r.costUsd, 0) / records.length) * 10000) / 10000
      : 0,
    lastRecordedAt: records[0]?.recordedAt ?? null,
  };
}

export function getContinuousLearningDashboards(): ContinuousLearningDashboards {
  const regression = getRegressionDashboard();
  return {
    regression,
    promptRanking: getPromptRanking(),
    modelRanking: getModelRanking(),
    sourceRanking: getSourceRanking(),
    topicStatistics: getTopicStatistics(),
    qualityTrend: getQualityTrends(),
    costTrend: getCostTrends(),
  };
}

export function getKnowledgeBaseResponse() {
  return { entries: refreshKnowledgeBase(), count: getKnowledgeBase().length };
}

export function getLearningRecordResponse(projectId: string) {
  return getLearningRecord(projectId);
}

export async function submitUserFeedback(projectId: string, feedback: { rating: number; comment?: string }) {
  const updated = updateLearningRecord(projectId, {
    userFeedback: {
      rating: feedback.rating,
      comment: feedback.comment,
      submittedAt: new Date().toISOString(),
    } satisfies UserFeedback,
  });
  refreshKnowledgeBase();
  return updated;
}

export function createExperiment(input: { name: string; promptA: string; promptB: string }) {
  return createPromptExperiment(input);
}

export function listExperimentsResponse() {
  return { experiments: listPromptExperiments() };
}

export function assignExperimentVariant(projectId: string, experimentId: string) {
  return assignAbVariant(projectId, experimentId);
}

export async function backfillLearningRecord(projectId: string) {
  const pipeline = await loadPipelineState(projectId);
  if (!pipeline || pipeline.status !== "completed") {
    throw new Error("Completed pipeline not found");
  }
  return recordGenerationLearning(projectId, pipeline);
}

export {
  getRegressionDashboard,
  getPromptRanking,
  getModelRanking,
  getSourceRanking,
  getTopicStatistics,
  getQualityTrends,
  getCostTrends,
};
