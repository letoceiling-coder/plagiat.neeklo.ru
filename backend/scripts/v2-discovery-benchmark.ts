/**
 * Phase 1B.1 discovery benchmark — run with GEN_MOCK_MODE=1 for offline, or real APIs.
 * Usage: npx tsx scripts/v2-discovery-benchmark.ts
 */
import { buildMockResearchCard, buildMockSearchGraph, buildMockSearchPlan, buildMockTaxonomy } from "../src/services/generation-v2/research/research-mock";
import {
  executeSearchPlan,
  rankingQualityMetrics,
} from "../src/services/generation-v2/research/source-discovery/search-planner-executor";

const TEST_TOPICS = [
  "Цифровая трансформация бухгалтерского учёта на предприятии ООО Ромашка",
  "Применение искусственного интеллекта в юридической практике LegalTech",
  "Маркетинговые стратегии в сфере электронной коммерции",
];

async function main() {
  process.env.GEN_MOCK_MODE = process.env.GEN_MOCK_MODE ?? "1";

  console.log("Phase 1B.1 Discovery Benchmark");
  console.log("GEN_MOCK_MODE=", process.env.GEN_MOCK_MODE);
  console.log("---");

  const rows: {
    topic: string;
    count: number;
    avgScore: number;
    durationMs: number;
    qualityRatio: number;
  }[] = [];

  for (const topic of TEST_TOPICS) {
    const taxonomy = buildMockTaxonomy(topic);
    const card = buildMockResearchCard(topic, taxonomy);
    const searchGraph = buildMockSearchGraph(card, { nodes: [], edges: [], keyConceptIds: [] });
    const searchPlan = buildMockSearchPlan(card, searchGraph);

    const result = await executeSearchPlan({
      projectId: "benchmark",
      topic,
      domain: taxonomy.domain,
      searchPlan,
    });
    const quality = rankingQualityMetrics(result.candidates);

    rows.push({
      topic: topic.slice(0, 50) + "…",
      count: result.candidates.length,
      avgScore: result.summary.avgScore,
      durationMs: result.summary.durationMs,
      qualityRatio: quality.qualityRatio,
    });
  }

  console.table(rows);
  const avgTime = Math.round(rows.reduce((s, r) => s + r.durationMs, 0) / rows.length);
  const avgCount = Math.round(rows.reduce((s, r) => s + r.count, 0) / rows.length);
  const avgQuality = rows.reduce((s, r) => s + r.qualityRatio, 0) / rows.length;
  console.log("---");
  console.log(`Среднее кол-во источников: ${avgCount}`);
  console.log(`Среднее время поиска: ${avgTime} ms`);
  console.log(`Средний quality ratio (top-40 score≥40): ${(avgQuality * 100).toFixed(0)}%`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
