// @ts-nocheck
import type { TopicStatistics, TrendPoint } from "../../shared/types/continuous-learning.types";
import { listLearningRecords } from "../learning-store";

export function getTopicStatistics(): TopicStatistics[] {
  const records = listLearningRecords();
  const byTopic = new Map<string, TopicStatistics & { qualitySum: number; qualityN: number }>();

  for (const r of records) {
    const key = r.topic.slice(0, 80);
    const prev = byTopic.get(key) ?? {
      topic: key,
      generations: 0,
      avgCostUsd: 0,
      avgLatencyMs: 0,
      avgQuality: null,
      avgSources: 0,
      successRate: 100,
      qualitySum: 0,
      qualityN: 0,
    };
    prev.generations += 1;
    prev.avgCostUsd += r.costUsd;
    prev.avgLatencyMs += r.latencyMs;
    prev.avgSources += r.sourcesCount;
    if (r.qualityScore != null) {
      prev.qualitySum += r.qualityScore;
      prev.qualityN += 1;
    }
    byTopic.set(key, prev);
  }

  return [...byTopic.values()]
    .map((t) => ({
      topic: t.topic,
      generations: t.generations,
      avgCostUsd: Math.round((t.avgCostUsd / t.generations) * 10000) / 10000,
      avgLatencyMs: Math.round(t.avgLatencyMs / t.generations),
      avgQuality: t.qualityN ? Math.round((t.qualitySum / t.qualityN) * 10) / 10 : null,
      avgSources: Math.round((t.avgSources / t.generations) * 10) / 10,
      successRate: 100,
    }))
    .sort((a, b) => b.generations - a.generations)
    .slice(0, 100);
}

function bucketByDay(records: ReturnType<typeof listLearningRecords>, valueFn: (r: (typeof records)[0]) => number): TrendPoint[] {
  const buckets = new Map<string, { sum: number; count: number }>();
  for (const r of records) {
    const day = r.recordedAt.slice(0, 10);
    const b = buckets.get(day) ?? { sum: 0, count: 0 };
    b.sum += valueFn(r);
    b.count += 1;
    buckets.set(day, b);
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({
      date,
      value: Math.round((v.sum / v.count) * 1000) / 1000,
      count: v.count,
    }));
}

export function getQualityTrends(): TrendPoint[] {
  return bucketByDay(
    listLearningRecords(),
    (r) => r.qualityScore ?? r.compositeScore
  );
}

export function getCostTrends(): TrendPoint[] {
  return bucketByDay(listLearningRecords(), (r) => r.costUsd);
}
