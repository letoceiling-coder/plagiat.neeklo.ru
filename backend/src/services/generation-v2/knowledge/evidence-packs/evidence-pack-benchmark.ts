// @ts-nocheck
import { randomUUID } from "crypto";
import type { EvidencePackStats, PackBuildContext } from "../../shared/types/evidence-pack.types";
import { buildSourceEvidencePack } from "./evidence-pack-builder";
import { buildTopicEvidencePack } from "./topic-pack-builder";
import { buildChapterEvidencePacks } from "./chapter-pack-builder";
import { analyzeCoverage } from "./coverage-analysis";
import { detectMissingKnowledge } from "./missing-knowledge-detector";
import { buildEvidencePackStats } from "./knowledge-completeness";

/** In-memory benchmark sample — no DB. */
export function runEvidencePackBenchmarkSample(): EvidencePackStats {
  const ctx: PackBuildContext = {
    projectId: "bench",
    topic: "Цифровая трансформация бухгалтерского учёта",
    domain: "economics",
    keyConcepts: ["учёт", "цифровизация", "эффективность", "управление"],
    tasks: ["Раскрыть теоретические основы", "Провести анализ практики"],
    object: "ООО Ромашка",
  };

  const c1 = randomUUID();
  const c2 = randomUUID();
  const sourcePack = buildSourceEvidencePack(ctx, {
    sourceId: "s1",
    sourceTitle: "Статья о цифровизации учёта",
    authors: ["Иванов И.И."],
    year: 2024,
    url: "https://example.com/1",
    sourceScore: 72,
    summary: "Статья рассматривает цифровизацию бухгалтерского учёта.",
    claims: [
      { id: c1, text: "Цифровизация повышает эффективность учёта.", type: "factual", confidence: 0.8, sourceId: "s1" },
      { id: c2, text: "Методология внедрения ERP-систем в организациях.", type: "methodological", confidence: 0.7, sourceId: "s1" },
    ],
    evidence: [
      { id: randomUUID(), claimId: c1, sourceId: "s1", excerpt: "повышает эффективность учёта", matchScore: 0.9, matchMethod: "lexical" },
    ],
    entities: [{ id: randomUUID(), label: "Иванов И.И.", entityType: "person" }],
    concepts: [{ id: randomUUID(), label: "цифровизация", domain: "economics" }],
    relations: [],
  });

  const topicPack = buildTopicEvidencePack(ctx, [sourcePack]);
  const chapterPacks = buildChapterEvidencePacks(ctx, [sourcePack]);
  const all = [sourcePack, topicPack, ...chapterPacks];
  const coverage = analyzeCoverage(ctx.keyConcepts, topicPack.claims, topicPack.concepts);
  const missing = detectMissingKnowledge(ctx, coverage, all.flatMap((p) => p.claims), ["Иванов И.И."]);

  return buildEvidencePackStats({
    packs: all.map((p) => ({ packType: p.packType, confidence: p.confidence, coverage: p.coverage })),
    coverage: coverage.ratio,
    missingKnowledge: missing,
    durationMs: 5,
    expectedPacks: 5,
  });
}
