// @ts-nocheck
import type { GenerationTask } from "../shared/types/generation-intelligence.types";
import type { WritingPackage } from "../shared/types/writing.types";
import type { GoldenBenchmarkCase } from "../shared/types/writer-quality.types";
import type { WriterMvpLoadContext } from "../shared/types/writer-mvp.types";
import { WRITER_MVP_PROMPT_VERSION } from "../writer-mvp/writer-mvp.constants";

export function buildSyntheticWritingPackage(golden: GoldenBenchmarkCase): WritingPackage {
  const section = golden.chapterPlan.sections[0];
  const sectionId = `sec-${golden.id}`;

  return {
    id: `wp-${golden.id}`,
    projectId: `proj-${golden.id}`,
    sectionId,
    chapterNum: golden.chapterPlan.chapterNum,
    sectionNum: 1,
    kind: "section",
    priority: 1,
    researchCard: {
      goal: golden.researchCard.goal,
      object: null,
      subject: golden.researchCard.subject,
      researchType: golden.researchCard.researchType as "mixed",
      keyConcepts: golden.researchCard.keyConcepts,
      tasks: golden.researchCard.tasks,
      researchQuestions: [],
    },
    knowledgeGraph: null,
    evidencePacks: [],
    chapterPlan: null,
    sectionPlan: {
      sectionNum: section.num,
      title: section.title,
      goal: golden.researchCard.goal,
      scope: golden.topic,
      expectedClaims: ["claim-a", "claim-b"],
      expectedEvidencePacks: [],
      expectedConcepts: golden.researchCard.keyConcepts,
      expectedEntities: [],
      expectedCitations: golden.expectations.expectedReferencesCount
        ? ["[1]", "[2]"]
        : [],
      expectedTables: [],
      expectedFigures: [],
      expectedConclusion: `Вывод по теме ${golden.topic}`,
      targetWords: golden.expectations.targetWords,
    },
    claims: [
      { id: "claim-a", text: `Claim for ${golden.topic}` },
      { id: "claim-b", text: `Secondary claim ${golden.direction}` },
    ],
    evidence: [],
    entities: [],
    concepts: golden.researchCard.keyConcepts.map((c, i) => ({ id: `c${i}`, label: c })),
    citations: Array.from({ length: golden.expectations.expectedReferencesCount }, (_, i) => ({
      label: `[${i + 1}]`,
      sourceId: `src-${i}`,
      title: `Source ${i + 1}`,
      authors: ["Author"],
      year: 2023,
      url: null,
    })),
    projectMemory: {
      rollingSummary: golden.topic,
      glossary: {},
      outlineVersion: 1,
      topic: golden.topic,
    },
    researchMemory: {},
    sectionMemory: {
      sectionId,
      title: section.title,
      goal: golden.researchCard.goal,
      scope: golden.topic,
      expectedConclusion: `Вывод ${golden.topic}`,
      terminology: golden.expectations.expectedTerminology,
      chapterNum: golden.chapterPlan.chapterNum,
      sectionNum: 1,
    },
    contextSummary: golden.topic,
    promptPack: {
      systemRules: ["Academic tone"],
      cardBrief: {
        goal: golden.researchCard.goal,
        object: null,
        subject: golden.researchCard.subject,
        researchType: golden.researchCard.researchType as "mixed",
        keyConcepts: golden.researchCard.keyConcepts,
        tasks: golden.researchCard.tasks,
        researchQuestions: [],
      },
      sectionDirectives: golden.expectations.expectedStructure,
      evidenceExcerpts: [],
      citationGuide: ["GOST"],
      constraints: ["Single section only"],
    },
    tokenBudget: {
      total: 8000,
      used: 2000,
      remaining: 6000,
      maxOutput: 8192,
      breakdown: {
        cardBrief: 200,
        chapterPlan: 100,
        sectionPlan: 150,
        claims: 100,
        evidence: 0,
        entities: 50,
        concepts: 50,
        citations: 50,
        memories: 100,
        contextSummary: 100,
        other: 0,
      },
    },
    sizeBytes: 4096,
    phase: "2B",
    builtAt: new Date().toISOString(),
  };
}

export function buildSyntheticGenerationTask(golden: GoldenBenchmarkCase, pkg: WritingPackage): GenerationTask {
  return {
    id: `task-${golden.id}`,
    projectId: pkg.projectId,
    writingPackage: pkg,
    targetModel: "stub-claude/sonnet",
    promptVersion: WRITER_MVP_PROMPT_VERSION,
    tokenBudget: pkg.tokenBudget,
    expectedLength: golden.expectations.targetWords,
    retryPolicy: { maxRetries: 2, backoffMs: 1000, retryOn: ["timeout"] },
    mergePolicy: {
      strategy: "sequential_concat",
      chapterMerge: "section_order",
      dedupeCitations: true,
      preserveSectionBoundaries: true,
    },
    priority: 1,
    dependencies: [],
    estimatedCostUsd: 0.1,
    estimatedTimeMs: 5000,
    parallelGroup: 1,
    dagNodeId: `node-${golden.id}`,
    humanizerStrategy: { enabled: false, passCount: 0, techniques: [], targetHumanScore: 0 },
    antiAiStrategy: { enabled: true, rules: ["citation_density"], minCitationPerSection: 1, avoidGenericPhrases: true },
    phase: "2C",
  };
}

export function buildSyntheticWriterContext(golden: GoldenBenchmarkCase): WriterMvpLoadContext {
  const pkg = buildSyntheticWritingPackage(golden);
  const task = buildSyntheticGenerationTask(golden, pkg);
  return {
    projectId: pkg.projectId,
    topic: golden.topic,
    taskId: task.id,
    generationTask: task,
    writingPackage: pkg,
  };
}
