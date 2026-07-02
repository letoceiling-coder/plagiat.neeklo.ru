/**
 * Phase 2A planning benchmark (in-memory, no Prisma).
 */
import { runPlanningPipeline } from "../src/services/generation-v2/planner/planning-pipeline";
import type { ResearchCard } from "../src/services/generation-v2/shared/types/research.types";
import type { EvidencePackV2 } from "../src/services/generation-v2/shared/types/evidence-pack.types";

function sampleCard(): ResearchCard {
  return {
    domain: "management",
    subdomain: "enterprise",
    academicField: "economics",
    speciality: "management",
    specialization: "digital",
    object: "ООО «Пример»",
    subject: "Цифровая трансформация управления",
    goal: "Разработать рекомендации по цифровой трансформации предприятия",
    tasks: ["Изучить теорию", "Провести анализ", "Разработать мероприятия"],
    methods: ["анализ", "сравнение"],
    researchType: "mixed",
    researchQuestions: ["Как цифровизация влияет на эффективность?"],
    hypothesis: null,
    novelty: "Комплексная модель",
    practicalValue: "Рекомендации для менеджмента",
    limitations: [],
    expectedResults: ["Модель зрелости", "Набор KPI", "План мероприятий"],
    practicalPart: "",
    experimentType: "none",
    keyConcepts: ["цифровая трансформация", "эффективность", "KPI"],
    keywords: ["digital"],
    technologies: [],
    requiredStandards: [],
    requiredLaws: [],
    legalBase: [],
    expectedStructure: "standard",
    confidence: {},
    version: 1,
    approvedAt: null,
  };
}

function samplePacks(): EvidencePackV2[] {
  const base = {
    projectId: "bench",
    summary: "pack",
    entities: [{ id: "e1", label: "KPI", entityType: "metric" }],
    concepts: [{ id: "c1", label: "цифровая трансформация", domain: "management" }],
    relations: [],
    rankedScore: 0.7,
    metadata: { phase: "1C.3" as const, builtAt: new Date().toISOString() },
  };

  const topic: EvidencePackV2 = {
    ...base,
    id: "topic",
    packType: "topic",
    packKey: "topic-main",
    topic: "Digital transformation",
    claims: [{ id: "tc1", text: "Digital transformation improves KPI", type: "fact", confidence: 0.8, rankScore: 0.7 }],
    evidence: [{ id: "te1", claimId: "tc1", sourceId: "s1", excerpt: "efficiency", matchScore: 0.8, matchMethod: "lexical", rankScore: 0.7 }],
    citations: [{ label: "[1]", sourceId: "s1", title: "Digital Enterprise", authors: ["A"], year: 2022, url: null }],
    confidence: 0.75,
    coverage: 0.7,
  };

  const chapters = [1, 2, 3].map((n) => ({
    ...base,
    id: `ch-${n}`,
    packType: "chapter" as const,
    packKey: `chapter-${n}`,
    topic: `Chapter ${n}`,
    claims: [
      { id: `c${n}a`, text: "Claim for chapter analysis and KPI framework", type: "fact", confidence: 0.8, rankScore: 0.7 },
      { id: `c${n}b`, text: "Supporting evidence on digital transformation", type: "fact", confidence: 0.75, rankScore: 0.65 },
      { id: `c${n}c`, text: "Methodology and classification overview", type: "fact", confidence: 0.7, rankScore: 0.6 },
    ],
    evidence: [
      { id: `e${n}a`, claimId: `c${n}a`, sourceId: "s1", excerpt: "data", matchScore: 0.8, matchMethod: "lexical", rankScore: 0.7 },
      { id: `e${n}b`, claimId: `c${n}b`, sourceId: "s2", excerpt: "KPI", matchScore: 0.7, matchMethod: "lexical", rankScore: 0.6 },
    ],
    citations: [{ label: "[1]", sourceId: "s1", title: "Source A", authors: ["B"], year: 2021, url: null }],
    confidence: 0.76,
    coverage: 0.72,
    metadata: { ...base.metadata, chapterNum: n },
  }));

  return [topic, ...chapters];
}

export function runPlanningBenchmarkSample() {
  const card = sampleCard();
  const packs = samplePacks();
  const load = {
    projectId: "bench",
    topic: "Цифровая трансформация ООО «Пример»",
    domain: "management",
    card,
    memory: {} as import("../src/services/generation-v2/shared/types/research.types").ResearchMemory,
    graph: null,
    evidencePacks: packs,
    topicPack: packs[0]!,
    readinessScore: 62,
    readinessPassed: true,
    chapterReadiness: [
      { chapterNum: 1, packKey: "chapter-1", title: "Ch1", score: 72, coverage: 0.7, confidence: 0.76, claimCount: 3, evidenceCount: 2, citationCount: 1, ready: true },
      { chapterNum: 2, packKey: "chapter-2", title: "Ch2", score: 68, coverage: 0.72, confidence: 0.76, claimCount: 3, evidenceCount: 2, citationCount: 1, ready: true },
      { chapterNum: 3, packKey: "chapter-3", title: "Ch3", score: 70, coverage: 0.72, confidence: 0.76, claimCount: 3, evidenceCount: 2, citationCount: 1, ready: true },
    ],
    sources: [
      { id: "s1", title: "Source A", provider: "openalex" },
      { id: "s2", title: "Source B", provider: "crossref" },
    ],
    claims: packs.flatMap((p) => p.claims.map((c) => ({ id: c.id, text: c.text }))),
    concepts: [{ id: "c1", label: "цифровая трансформация" }],
    entities: [{ id: "e1", label: "KPI" }],
  };

  return runPlanningPipeline(load);
}

if (require.main === module) {
  const result = runPlanningBenchmarkSample();
  console.log("--- Phase 2A Planning Benchmark ---");
  console.log("Outline Score:", result.metrics.outlineScore);
  console.log("Chapter plans:", result.chapterPlans.length);
  console.log("Section plans:", result.metrics.sectionPlans);
  console.log("Critic iterations:", result.metrics.criticIterations);
  console.log("Validation OK:", result.metrics.validationOk);
  console.log("Chapter readiness avg:", result.metrics.chapterReadinessAvg);
  console.log("Approval:", result.metrics.approvalStatus);
  for (const ch of result.chapterPlans) {
    console.log(`  Ch.${ch.chapterNum}: readiness=${ch.readinessScore} sections=${ch.sections.length} pack=${ch.evidencePackKey}`);
  }
}
