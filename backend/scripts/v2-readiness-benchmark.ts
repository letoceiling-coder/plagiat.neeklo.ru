/**
 * Phase 1C.4 research readiness benchmark (in-memory, no Prisma).
 */
import { runReadinessEngine } from "../src/services/generation-v2/research/readiness/readiness-engine";
import type { ResearchCard } from "../src/services/generation-v2/shared/types/research.types";
import type { EvidencePackV2 } from "../src/services/generation-v2/shared/types/evidence-pack.types";

function sampleCard(): ResearchCard {
  return {
    domain: "economics",
    subdomain: "management",
    academicField: "economics",
    speciality: "enterprise",
    specialization: "digital",
    object: "Company X",
    subject: "Digital transformation",
    goal: "Analyze digital transformation impact on enterprise efficiency",
    tasks: [
      "Review literature on digital transformation",
      "Identify key performance indicators",
      "Assess implementation models",
    ],
    methods: ["analysis", "comparison"],
    researchType: "theoretical",
    researchQuestions: ["How does digital transformation affect efficiency?"],
    hypothesis: null,
    novelty: "Integrated KPI framework",
    practicalValue: "Guidelines for managers",
    limitations: [],
    expectedResults: ["Model of digital maturity", "KPI set"],
    practicalPart: "",
    experimentType: "none",
    keyConcepts: ["digital transformation", "efficiency", "KPI"],
    keywords: ["digital", "transformation"],
    technologies: [],
    requiredStandards: [],
    requiredLaws: [],
    legalBase: [],
    expectedStructure: "intro-theory-analysis-conclusion",
    confidence: {},
    version: 1,
    approvedAt: null,
  };
}

function samplePacks(): EvidencePackV2[] {
  const base = {
    projectId: "bench",
    summary: "Chapter summary",
    entities: [],
    concepts: [],
    relations: [],
    rankedScore: 0.7,
    metadata: { phase: "1C.3" as const, builtAt: new Date().toISOString() },
  };

  return [1, 2, 3].map((n) => ({
    ...base,
    id: `ch-${n}`,
    packType: "chapter" as const,
    packKey: `chapter_${n}`,
    topic: `Chapter ${n}`,
    claims: [
      { id: `c${n}a`, text: "Digital transformation improves efficiency metrics", type: "fact", confidence: 0.8, rankScore: 0.7 },
      { id: `c${n}b`, text: "KPI frameworks support implementation models", type: "fact", confidence: 0.75, rankScore: 0.65 },
    ],
    evidence: [
      { id: `e${n}a`, claimId: `c${n}a`, sourceId: "s1", excerpt: "efficiency gains", matchScore: 0.8, matchMethod: "lexical", rankScore: 0.7 },
      { id: `e${n}b`, claimId: `c${n}b`, sourceId: "s2", excerpt: "KPI models", matchScore: 0.7, matchMethod: "lexical", rankScore: 0.6 },
    ],
    citations: [
      { label: "[1]", sourceId: "s1", title: "Digital Enterprise", authors: ["A"], year: 2022, url: null },
    ],
    confidence: 0.76,
    coverage: 0.72,
    metadata: { ...base.metadata, chapterNum: n },
  }));
}

export function runReadinessBenchmarkSample() {
  const card = sampleCard();
  const packs = samplePacks();
  const claims = packs.flatMap((p) => p.claims);
  const evidence = packs.flatMap((p) => p.evidence);
  const sources = [
    { id: "s1", title: "Source A", provider: "openalex" },
    { id: "s2", title: "Source B", provider: "crossref" },
    { id: "s3", title: "Source C", provider: "openalex" },
  ];

  return runReadinessEngine({
    projectId: "bench",
    topic: "Digital transformation",
    card,
    claims,
    evidence,
    sources,
    packs,
    packStats: {
      packCount: packs.length + 2,
      topicPacks: 1,
      chapterPacks: 3,
      sourcePacks: 3,
      coverage: 0.75,
      avgConfidence: 0.76,
      knowledgeCompleteness: 0.69,
      missingKnowledge: [{ kind: "concept", label: "legacy systems", reason: "No claims" }],
      durationMs: 12,
      phase: "1C.3",
    },
    verificationReport: {
      total: 5,
      verified: 4,
      rejected: 1,
      pending: 0,
      avgSourceScore: 62,
      avgVerificationMs: 100,
      successRate: 0.8,
      durationMs: 500,
    },
    knowledgeValidation: { valid: true, errors: [], warnings: [], checkedAt: new Date().toISOString() },
    minSources: 5,
  });
}

if (require.main === module) {
  const result = runReadinessBenchmarkSample();
  console.log("--- Phase 1C.4 Research Readiness Benchmark ---");
  console.log("Research Readiness Score:", result.metrics.readinessScore);
  console.log("Passed:", result.metrics.passed);
  console.log("Decision:", result.decision.action);
  console.log("Task coverage:", result.metrics.taskCoverage);
  console.log("Objective coverage:", result.metrics.objectiveCoverage);
  console.log("Evidence coverage:", result.metrics.evidenceCoverage);
  console.log("Citation coverage:", result.metrics.citationCoverage);
  console.log("Source balance:", result.metrics.sourceBalance);
  console.log("Chapter readiness avg:", result.metrics.chapterReadinessAvg);
  console.log("Missing evidence:", result.report.missingEvidence.length);
  console.log("Chapter packs ready:", result.report.chapterReadiness.filter((c) => c.ready).length);
}
