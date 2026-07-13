// @ts-nocheck
import { getContinuousLearningDashboards } from "../continuous-learning";
import type { AnalysisReport } from "../shared/types/adaptive-optimization.types";

export function runAnalysis(): AnalysisReport {
  const dashboards = getContinuousLearningDashboards();
  const insights: string[] = [];

  const topPrompt = dashboards.promptRanking[0];
  const topModel = dashboards.modelRanking[0];
  const regression = dashboards.regression;

  if (topPrompt && topPrompt.samples >= 3) {
    insights.push(`Top prompt "${topPrompt.label}" score ${topPrompt.score} (n=${topPrompt.samples})`);
  }
  if (topModel && topModel.samples >= 3) {
    insights.push(`Top model "${topModel.label}" score ${topModel.score}, avg cost $${topModel.avgCostUsd}`);
  }
  if (regression.regressionDeltaQuality != null && regression.regressionDeltaQuality < 0) {
    insights.push(`Quality regression detected: delta ${regression.regressionDeltaQuality}`);
  }
  if (regression.regressionDeltaCost != null && regression.regressionDeltaCost > 0) {
    insights.push(`Cost regression detected: delta $${regression.regressionDeltaCost}`);
  }

  const weakTopics = dashboards.topicStatistics.filter((t) => t.avgQuality != null && t.avgQuality < 70);
  if (weakTopics.length) {
    insights.push(`${weakTopics.length} topics below quality threshold 70`);
  }

  return {
    generatedAt: new Date().toISOString(),
    promptRanking: dashboards.promptRanking.map((r) => ({
      label: r.label,
      score: r.score,
      samples: r.samples,
    })),
    modelRanking: dashboards.modelRanking.map((r) => ({
      label: r.label,
      score: r.score,
      avgCostUsd: r.avgCostUsd,
    })),
    topicStatistics: dashboards.topicStatistics.map((t) => ({
      topic: t.topic,
      generations: t.generations,
      avgQuality: t.avgQuality,
    })),
    qualityTrend: dashboards.qualityTrend.map((p) => ({ date: p.date, value: p.value })),
    costTrend: dashboards.costTrend.map((p) => ({ date: p.date, value: p.value })),
    regression: {
      deltaQuality: regression.regressionDeltaQuality,
      deltaCost: regression.regressionDeltaCost,
    },
    insights,
  };
}
