// @ts-nocheck
import prisma from "../../../../lib/prisma";
import { env } from "../../../../config/env";
import { logger } from "../../../../lib/logger";
import { generationV2EventRepo } from "../../shared/repositories/prisma.repositories";
import type { ResearchCard, ResearchMemory } from "../../shared/types/research.types";
import type {
  ResearchReadinessApiResponse,
  ResearchReadinessMetrics,
  ResearchReadinessReport,
  ResearchReadinessResult,
} from "../../shared/types/research-readiness.types";
import type { EvidencePackV2 } from "../../shared/types/evidence-pack.types";
import { validateKnowledgeGraph } from "../../knowledge/normalization/knowledge-validator";
import type { KnowledgeGraphSnapshot } from "../../knowledge/normalization/knowledge-graph-builder";
import { runReadinessEngine } from "./readiness-engine";
import { formatResearchReportMarkdown, buildResearchReportSummary } from "./research-report";

async function loadReadinessData(projectId: string) {
  const [project, rc, sources, claims, evidence, packs, graph] = await Promise.all([
    prisma.generationV2Project.findUnique({ where: { id: projectId } }),
    prisma.generationV2ResearchCard.findUnique({ where: { projectId } }),
    prisma.generationV2Source.findMany({
      where: { projectId, verification: "verified", userExcluded: false },
      select: { id: true, title: true, provider: true },
    }),
    prisma.generationV2Claim.findMany({
      where: { projectId, origin: "source", status: "active" },
      select: { id: true, text: true, type: true },
    }),
    prisma.generationV2Evidence.findMany({
      where: { source: { projectId } },
      select: { id: true, claimId: true, sourceId: true, matchMethod: true },
    }),
    prisma.generationV2EvidencePack.findMany({ where: { projectId } }),
    prisma.generationV2KnowledgeGraph.findUnique({ where: { projectId } }),
  ]);

  if (!project) throw new Error("Project not found");
  if (!rc?.cardJson) throw new Error("Research card not found — run research pipeline first");

  const memory = (rc.researchMemoryJson ?? {}) as ResearchMemory;
  const packRows = packs.map((p) => p.packJson as EvidencePackV2);

  let knowledgeValidation = null;
  if (graph?.graphJson) {
    knowledgeValidation = validateKnowledgeGraph(graph.graphJson as KnowledgeGraphSnapshot);
  }

  return {
    project,
    card: rc.cardJson as ResearchCard,
    memory,
    sources,
    claims,
    evidence,
    packs: packRows,
    packStats: memory.evidencePackStats ?? null,
    verificationReport: memory.sourceVerificationReport ?? null,
    knowledgeValidation,
  };
}

async function persistReadiness(projectId: string, result: ResearchReadinessResult) {
  const rc = await prisma.generationV2ResearchCard.findUnique({ where: { projectId } });
  const memory = (rc?.researchMemoryJson ?? {}) as ResearchMemory;

  await prisma.generationV2ResearchCard.update({
    where: { projectId },
    data: {
      researchMemoryJson: {
        ...memory,
        researchReadinessReport: result.report,
        researchReadinessMetrics: result.metrics,
        researchReadinessDecision: result.decision,
      } as object,
    },
  });
}

export async function computeResearchReadiness(
  projectId: string,
  retryAttempt = 0
): Promise<ResearchReadinessResult> {
  const data = await loadReadinessData(projectId);
  return runReadinessEngine({
    projectId,
    topic: data.project.topic,
    card: data.card,
    claims: data.claims,
    evidence: data.evidence,
    sources: data.sources,
    packs: data.packs,
    packStats: data.packStats,
    verificationReport: data.verificationReport,
    knowledgeValidation: data.knowledgeValidation,
    minSources: env.genMinSources,
    retryAttempt,
  });
}

export async function runResearchReadinessPhase1C4(
  projectId: string,
  retryAttempt = 0
): Promise<ResearchReadinessResult> {
  const started = Date.now();
  await generationV2EventRepo.append(projectId, "ResearchReadinessStarted", { retryAttempt });

  const result = await computeResearchReadiness(projectId, retryAttempt);
  await persistReadiness(projectId, result);

  await generationV2EventRepo.append(projectId, "ResearchReadinessCompleted", {
    readinessScore: result.metrics.readinessScore,
    passed: result.metrics.passed,
    decision: result.decision.action,
    durationMs: Date.now() - started,
  });

  logger.info(
    `[gen-v2] research readiness 1C.4 project=${projectId} score=${result.metrics.readinessScore} decision=${result.decision.action}`
  );

  return result;
}

export async function getResearchReadinessResponse(projectId: string): Promise<ResearchReadinessApiResponse> {
  const project = await prisma.generationV2Project.findUnique({
    where: { id: projectId },
    include: { researchCard: true },
  });
  if (!project) throw new Error("Project not found");

  const memory = (project.researchCard?.researchMemoryJson ?? {}) as ResearchMemory & {
    researchReadinessReport?: ResearchReadinessReport;
    researchReadinessMetrics?: ResearchReadinessMetrics;
    researchReadinessDecision?: ResearchReadinessResult["decision"];
  };

  if (memory.researchReadinessReport) {
    return {
      status: "ready",
      report: memory.researchReadinessReport,
      metrics: memory.researchReadinessMetrics ?? memory.researchReadinessReport.metrics,
      decision: memory.researchReadinessDecision ?? memory.researchReadinessReport.decision,
    };
  }

  if (["researching", "draft"].includes(project.status)) {
    return { status: "pending", report: null, metrics: null, decision: null };
  }

  try {
    const result = await computeResearchReadiness(projectId);
    return { status: "ready", report: result.report, metrics: result.metrics, decision: result.decision };
  } catch {
    return { status: "failed", report: null, metrics: null, decision: null };
  }
}

export async function getResearchReadinessMetricsResponse(projectId: string): Promise<ResearchReadinessMetrics | null> {
  const data = await getResearchReadinessResponse(projectId);
  return data.metrics;
}

export async function getResearchReadinessReportResponse(projectId: string) {
  const data = await getResearchReadinessResponse(projectId);
  if (!data.report) return { status: data.status, summary: null, markdown: null };
  return {
    status: data.status,
    summary: buildResearchReportSummary(data.report),
    markdown: formatResearchReportMarkdown(data.report),
    report: data.report,
  };
}

export { formatResearchReportMarkdown, buildResearchReportSummary };
