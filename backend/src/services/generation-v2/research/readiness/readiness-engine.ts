// @ts-nocheck
import type {
  CoverageReport,
  MissingEvidenceItem,
  ResearchReadinessMetrics,
  ResearchReadinessReport,
  ResearchReadinessResult,
} from "../../shared/types/research-readiness.types";
import type { EvidencePackStats, EvidencePackV2 } from "../../shared/types/evidence-pack.types";
import type { ResearchCard } from "../../shared/types/research.types";
import type { VerificationReport } from "../../shared/types/verification.types";
import type { KnowledgeValidationReport } from "../../knowledge/normalization/knowledge-validator";
import { DEFAULT_READINESS_THRESHOLDS, READINESS_WEIGHTS } from "./readiness-constants";
import { computeTaskCoverage } from "./task-coverage";
import { computeObjectiveCoverage } from "./objective-coverage";
import { computeEvidenceCoverage } from "./evidence-coverage";
import { computeCitationCoverage } from "./citation-coverage";
import { computeEvidenceDiversity } from "./evidence-diversity";
import { computeSourceBalance } from "./source-balance";
import { computeChapterReadiness } from "./chapter-readiness";
import { computeResearchCompleteness } from "./research-completeness";
import { decideWorkflowAction } from "./workflow-decision";

export interface ReadinessEngineInput {
  projectId: string;
  topic: string;
  card: ResearchCard;
  claims: Array<{ id: string; text: string; type?: string }>;
  evidence: Array<{ id: string; claimId: string; sourceId: string; matchMethod?: string }>;
  sources: Array<{ id: string; title: string; provider: string }>;
  packs: EvidencePackV2[];
  packStats: EvidencePackStats | null;
  verificationReport: VerificationReport | null;
  knowledgeValidation: KnowledgeValidationReport | null;
  minSources: number;
  retryAttempt?: number;
  threshold?: number;
}

function buildObjectives(card: ResearchCard): string[] {
  const items: string[] = [];
  if (card.goal) items.push(card.goal);
  items.push(...(Array.isArray(card.researchQuestions) ? card.researchQuestions : []));
  items.push(...(Array.isArray(card.expectedResults) ? card.expectedResults : []));
  return items.filter(Boolean);
}

function buildMissingEvidence(
  taskCoverage: CoverageReport["taskCoverage"],
  objectiveCoverage: CoverageReport["objectiveCoverage"],
  chapterReadiness: ReturnType<typeof computeChapterReadiness>,
  packStats: EvidencePackStats | null
): MissingEvidenceItem[] {
  const missing: MissingEvidenceItem[] = [];

  for (const t of taskCoverage.missing) {
    missing.push({ kind: "task", label: t, reason: "No supporting claims in evidence packs" });
  }
  for (const o of objectiveCoverage.missing) {
    missing.push({ kind: "objective", label: o, reason: "Goal/question not reflected in claims" });
  }
  for (const ch of chapterReadiness.filter((c) => !c.ready)) {
    missing.push({
      kind: "chapter",
      label: ch.title,
      reason: `Chapter score ${ch.score} below threshold`,
      chapterNum: ch.chapterNum,
    });
  }
  for (const mk of packStats?.missingKnowledge ?? []) {
    missing.push({ kind: "concept", label: mk.label, reason: mk.reason });
  }

  return missing;
}

export function computeReadinessScore(parts: {
  taskCoverage: number;
  objectiveCoverage: number;
  evidenceCoverage: number;
  citationCoverage: number;
  evidenceDiversity: number;
  sourceBalance: number;
  chapterReadinessAvg: number;
  researchCompleteness: number;
}): number {
  const w = READINESS_WEIGHTS;
  const weighted =
    parts.taskCoverage * w.taskCoverage +
    parts.objectiveCoverage * w.objectiveCoverage +
    parts.evidenceCoverage * w.evidenceCoverage +
    parts.citationCoverage * w.citationCoverage +
    parts.evidenceDiversity * w.evidenceDiversity +
    parts.sourceBalance * w.sourceBalance +
    parts.chapterReadinessAvg * w.chapterReadiness +
    parts.researchCompleteness * w.researchCompleteness;

  return Math.round(Math.min(100, Math.max(0, weighted)));
}

export function runReadinessEngine(input: ReadinessEngineInput): ResearchReadinessResult {
  const started = Date.now();
  const threshold = input.threshold ?? DEFAULT_READINESS_THRESHOLDS.readinessMin;
  const retryAttempt = input.retryAttempt ?? 0;

  const taskCoverage = computeTaskCoverage(Array.isArray(input.card.tasks) ? input.card.tasks : [], input.claims);
  const objectiveCoverage = computeObjectiveCoverage(buildObjectives(input.card), input.claims);
  const evidenceCoverage = computeEvidenceCoverage(input.claims, input.evidence);
  const citationCoverage = computeCitationCoverage(input.claims, input.packs);

  const chapterPacks = input.packs.filter((p) => p.packType === "chapter");
  const chapterReadiness = computeChapterReadiness(chapterPacks);
  const chapterReadinessAvg =
    chapterReadiness.length > 0
      ? chapterReadiness.reduce((s, c) => s + c.score, 0) / chapterReadiness.length
      : evidenceCoverage.score;

  const evidenceDiversity = computeEvidenceDiversity(input.evidence, input.claims, input.sources);
  const sourceBalance = computeSourceBalance(input.sources, input.evidence);
  const researchCompleteness = computeResearchCompleteness(
    input.packStats,
    input.knowledgeValidation,
    chapterReadinessAvg
  );

  const readinessScore = computeReadinessScore({
    taskCoverage: taskCoverage.score,
    objectiveCoverage: objectiveCoverage.score,
    evidenceCoverage: evidenceCoverage.score,
    citationCoverage: citationCoverage.score,
    evidenceDiversity: evidenceDiversity.score,
    sourceBalance: sourceBalance.score,
    chapterReadinessAvg,
    researchCompleteness: researchCompleteness.score,
  });

  const verifiedCount = input.verificationReport?.verified ?? input.sources.length;
  const verificationSuccessRate = input.verificationReport?.successRate ?? (input.sources.length ? 1 : 0);
  const avgSourceScore = input.verificationReport?.avgSourceScore ?? 60;

  const decision = decideWorkflowAction({
    readinessScore,
    threshold,
    verifiedCount,
    minSources: input.minSources,
    verificationSuccessRate,
    avgSourceScore,
    sourceBalanceScore: sourceBalance.score,
    retryAttempt,
  });

  const coverage: CoverageReport = {
    taskCoverage,
    objectiveCoverage,
    evidenceCoverage,
    citationCoverage,
  };

  const missingEvidence = buildMissingEvidence(taskCoverage, objectiveCoverage, chapterReadiness, input.packStats);

  const metrics: ResearchReadinessMetrics = {
    readinessScore,
    threshold,
    passed: decision.proceed,
    taskCoverage: taskCoverage.score,
    objectiveCoverage: objectiveCoverage.score,
    evidenceCoverage: evidenceCoverage.score,
    citationCoverage: citationCoverage.score,
    evidenceDiversity: evidenceDiversity.score,
    sourceBalance: sourceBalance.score,
    chapterReadinessAvg: Math.round(chapterReadinessAvg),
    researchCompleteness: researchCompleteness.score,
    verifiedSources: verifiedCount,
    minSources: input.minSources,
    durationMs: Date.now() - started,
    phase: "1C.4",
  };

  const report: ResearchReadinessReport = {
    projectId: input.projectId,
    topic: input.topic,
    readinessScore,
    threshold,
    passed: decision.proceed,
    metrics,
    coverage,
    chapterReadiness,
    missingEvidence,
    sourceBalance,
    evidenceDiversity,
    researchCompleteness,
    knowledgeValidation: input.knowledgeValidation,
    decision,
    generatedAt: new Date().toISOString(),
    phase: "1C.4",
  };

  return { report, metrics, decision };
}
