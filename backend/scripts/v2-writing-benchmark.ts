/**
 * Phase 2B writing preparation benchmark (in-memory).
 */
import { runWritingPreparation } from "../src/services/generation-v2/writing/writing-package-builder";
import type { WritingLoadContext } from "../src/services/generation-v2/shared/types/writing.types";
import type { ResearchCard } from "../src/services/generation-v2/shared/types/research.types";
import type { EvidencePackV2 } from "../src/services/generation-v2/shared/types/evidence-pack.types";
import type { ChapterPlanV2, SectionPlan, VkrOutlineV2 } from "../src/services/generation-v2/shared/types/planning.types";

function sampleCard(): ResearchCard {
  return {
    domain: "management",
    subdomain: "x",
    academicField: "economics",
    speciality: "management",
    specialization: "digital",
    object: "ООО «Пример»",
    subject: "Цифровая трансформация",
    goal: "Разработать рекомендации по цифровой трансформации",
    tasks: ["Теория", "Анализ", "Рекомендации"],
    methods: ["анализ"],
    researchType: "mixed",
    researchQuestions: ["Как цифровизация влияет на KPI?"],
    hypothesis: null,
    novelty: "Модель",
    practicalValue: "Практика",
    limitations: [],
    expectedResults: ["Модель", "KPI", "План"],
    practicalPart: "",
    experimentType: "none",
    keyConcepts: ["цифровая трансформация", "KPI"],
    keywords: [],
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

function sectionPlan(num: string, title: string): SectionPlan {
  return {
    sectionNum: num,
    title,
    goal: `Goal ${num}`,
    scope: `Scope ${num}`,
    expectedClaims: ["Claim A", "Claim B"],
    expectedEvidencePacks: [`chapter-${num.split(".")[0]}`],
    expectedConcepts: ["цифровая трансформация"],
    expectedEntities: ["KPI"],
    expectedCitations: ["[1]"],
    expectedTables: [],
    expectedFigures: [],
    expectedConclusion: `Conclusion ${num}`,
    targetWords: 3500,
  };
}

function chapterPlan(n: number): ChapterPlanV2 {
  return {
    chapterNum: n,
    title: `Глава ${n}`,
    goal: `Goal chapter ${n}`,
    expectedOutcome: `Outcome ${n}`,
    sections: [sectionPlan(`${n}.1`, "S1"), sectionPlan(`${n}.2`, "S2"), sectionPlan(`${n}.3`, "S3")],
    expectedClaims: ["C1", "C2"],
    expectedEvidence: ["E1"],
    expectedSources: ["s1"],
    expectedTables: [],
    expectedFigures: [],
    expectedTerminology: ["KPI"],
    expectedResults: ["R1"],
    experimentSection: false,
    constraints: [],
    targetWords: 10000,
    status: "approved",
    readinessScore: 75,
    evidencePackKey: `chapter-${n}`,
    evidencePackId: `pack-${n}`,
  };
}

function chapterPack(n: number): EvidencePackV2 {
  return {
    id: `pack-${n}`,
    projectId: "bench",
    packType: "chapter",
    packKey: `chapter-${n}`,
    topic: `Ch ${n}`,
    summary: "summary",
    claims: [
      { id: `c${n}a`, text: "Digital transformation KPI analysis claim", type: "fact", confidence: 0.8, rankScore: 0.7 },
      { id: `c${n}b`, text: "Methodology classification claim", type: "fact", confidence: 0.75, rankScore: 0.65 },
    ],
    evidence: [
      { id: `e${n}a`, claimId: `c${n}a`, sourceId: "s1", excerpt: "efficiency data excerpt", matchScore: 0.8, matchMethod: "lexical", rankScore: 0.7 },
    ],
    entities: [{ id: "e1", label: "KPI", entityType: "metric" }],
    concepts: [{ id: "c1", label: "цифровая трансформация", domain: "mgmt" }],
    relations: [],
    citations: [{ label: "[1]", sourceId: "s1", title: "Source A", authors: ["A"], year: 2022, url: null }],
    confidence: 0.76,
    coverage: 0.72,
    rankedScore: 0.7,
    metadata: { phase: "1C.3", builtAt: new Date().toISOString(), chapterNum: n },
  };
}

function buildContext(): WritingLoadContext {
  const card = sampleCard();
  const chapterPlans = [1, 2, 3].map(chapterPlan);
  const packs = [1, 2, 3].map(chapterPack);
  const outline: VkrOutlineV2 = {
    introduction: { title: "Введение", targetPages: 3 },
    chapters: chapterPlans.map((p) => ({
      number: p.chapterNum,
      title: p.title,
      targetPages: 25,
      sections: p.sections.map((s) => ({ number: s.sectionNum, title: s.title, targetPages: 8 })),
      summaryTitle: `Выводы ${p.chapterNum}`,
    })),
    conclusion: { title: "Заключение", targetPages: 4 },
    bibliography: { title: "Список", minSources: 40 },
    appendices: [],
    version: 1,
    approvedAt: new Date().toISOString(),
  };

  const sections = chapterPlans.flatMap((cp) =>
    cp.sections.map((sp, idx) => ({
      id: `sec-${cp.chapterNum}-${idx}`,
      kind: "section" as const,
      chapterNum: cp.chapterNum,
      sectionNum: idx + 1,
      sortOrder: cp.chapterNum * 10 + idx,
      title: `${sp.sectionNum} ${sp.title}`,
      targetWords: sp.targetWords,
      memorySnapshot: sp,
      chapterPlanId: `cp-${cp.chapterNum}`,
    }))
  );

  return {
    projectId: "bench",
    topic: "Цифровая трансформация",
    domain: "management",
    card,
    researchMemory: {
      taxonomy: { domain: "management", subdomain: "x", academicField: "e", speciality: "s", specialization: "sp", confidence: 0.8 },
      researchCard: card,
      ontology: { root: "r", nodes: [], edges: [] },
      conceptGraph: { nodes: [], edges: [], keyConceptIds: [] },
      searchGraph: { nodes: [], queryEdges: [], weightedQueries: [] },
      searchPlan: { passes: [], stopConditions: { minVerifiedSources: 5, minCompositeScore: 50, maxPasses: 3 } },
      searchPassStats: [],
      sourceDiscoverySummary: null,
      knowledgeIngestStats: null,
      frozenAt: null,
      researchReadinessMetrics: { readinessScore: 62, passed: true, threshold: 55, taskCoverage: 60, objectiveCoverage: 50, evidenceCoverage: 80, citationCoverage: 70, evidenceDiversity: 60, sourceBalance: 55, chapterReadinessAvg: 70, researchCompleteness: 65, verifiedSources: 5, minSources: 5, durationMs: 10, phase: "1C.4" },
    },
    projectMemoryJson: { planningOutline: outline, planningMetrics: { outlineVersion: 1, outlineScore: 87 } },
    outline,
    graph: { nodes: [], edges: [], contradictions: [], duplicates: [], version: "1", phase: "1C.2" },
    evidencePacks: packs,
    chapterPlans,
    sections,
    claims: packs.flatMap((p) => p.claims.map((c) => ({ id: c.id, text: c.text }))),
    evidence: packs.flatMap((p) => p.evidence.map((e) => ({ id: e.id, claimId: e.claimId, sourceId: e.sourceId, excerpt: e.excerpt }))),
    entities: [{ id: "e1", label: "KPI", entityType: "metric" }],
    concepts: [{ id: "c1", label: "цифровая трансформация" }],
    sources: [{ id: "s1", title: "Source A", authors: ["Author"], year: 2022, url: null }],
  };
}

export function runWritingBenchmarkSample() {
  return runWritingPreparation(buildContext());
}

if (require.main === module) {
  const result = runWritingBenchmarkSample();
  console.log("--- Phase 2B Writing Preparation Benchmark ---");
  console.log("Writing Readiness:", result.readiness.score, result.readiness.passed ? "PASSED" : "FAIL");
  console.log("Chapter packages:", result.chapterPackages.length);
  console.log("Section packages:", result.metrics.sectionPackages);
  console.log("Avg package size bytes:", result.metrics.avgPackageSizeBytes);
  console.log("Total token budget:", result.metrics.totalTokenBudget);
  console.log("Avg token used:", result.metrics.avgTokenUsed);
  console.log("Avg token remaining:", result.metrics.avgTokenRemaining);
  console.log("Validation OK:", result.metrics.validationOk);
}
