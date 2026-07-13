// @ts-nocheck
import type { RankingEntry } from "../shared/types/continuous-learning.types";
import { listLearningRecords } from "../learning-store";
import { getAutomaticPromptRanking } from "../prompt-experiments";

function aggregateByKey(
  records: ReturnType<typeof listLearningRecords>,
  keyFn: (r: ReturnType<typeof listLearningRecords>[0]) => string
): RankingEntry[] {
  const map = new Map<string, { score: number; cost: number; quality: number; latency: number; n: number }>();

  for (const r of records) {
    const key = keyFn(r);
    const prev = map.get(key) ?? { score: 0, cost: 0, quality: 0, latency: 0, n: 0 };
    prev.score += r.compositeScore;
    prev.cost += r.costUsd;
    prev.quality += r.qualityScore ?? 85;
    prev.latency += r.latencyMs;
    prev.n += 1;
    map.set(key, prev);
  }

  return [...map.entries()]
    .map(([label, v]) => ({
      id: label,
      label,
      score: Math.round((v.score / v.n) * 10) / 10,
      samples: v.n,
      avgCostUsd: Math.round((v.cost / v.n) * 10000) / 10000,
      avgQuality: Math.round((v.quality / v.n) * 10) / 10,
      avgLatencyMs: Math.round(v.latency / v.n),
    }))
    .sort((a, b) => b.score - a.score);
}

export function getPromptRanking(): RankingEntry[] {
  const fromExperiments = getAutomaticPromptRanking().map((r, i) => ({
    id: `prompt-${i}`,
    label: r.prompt,
    score: Math.round(r.score * 1000) / 10,
    samples: r.samples,
    avgCostUsd: 0,
    avgQuality: 0,
    avgLatencyMs: 0,
  }));

  if (fromExperiments.length) return fromExperiments;

  return aggregateByKey(listLearningRecords(), (r) => r.prompt.tag);
}

export function getModelRanking(): RankingEntry[] {
  return aggregateByKey(listLearningRecords(), (r) => r.model.writerModel);
}

export function getSourceRanking(): RankingEntry[] {
  return aggregateByKey(listLearningRecords(), (r) => `${r.sourcesCount} sources`);
}
