// @ts-nocheck
import prisma from "../../../lib/prisma";
import { env } from "../../../config/env";
import { logger } from "../../../lib/logger";
import { generationV2EventRepo, generationV2ProjectRepo } from "../shared/repositories/prisma.repositories";
import { buildResearchMemory, mergeResearchCardEdits } from "../memory/research-memory.service";
import {
  runConceptGraph,
  runOntology,
  runResearchCard,
  runSearchGraph,
  runSearchPlanner,
  runTaxonomy,
} from "./research-pipeline";
import { runSourceDiscoveryPhase1B1 } from "./source-discovery/discovery-handler";
import { runSourceVerificationPhase1B2 } from "./source-verification";
import { runKnowledgeExtractionPhase1C1, runKnowledgeNormalizationPhase1C2, runEvidencePacksPhase1C3 } from "../knowledge";
import { runResearchReadinessPhase1C4, MAX_READINESS_RETRIES } from "./readiness";
import type { ResearchCard, ResearchCardApiResponse, ResearchMemory } from "../shared/types/research.types";
import type { ResearchReadinessResult } from "../shared/types/research-readiness.types";

async function reloadResearchMemory(projectId: string, fallback: ResearchMemory): Promise<ResearchMemory> {
  const rc = await prisma.generationV2ResearchCard.findUnique({ where: { projectId } });
  return (rc?.researchMemoryJson as ResearchMemory) ?? fallback;
}

async function runPostVerifyKnowledgePipeline(projectId: string) {
  const knowledgeStats = await runKnowledgeExtractionPhase1C1(projectId);
  const normalizationStats = await runKnowledgeNormalizationPhase1C2(projectId);
  const evidencePackStats = await runEvidencePacksPhase1C3(projectId);
  return { knowledgeStats, normalizationStats, evidencePackStats };
}

/** Phase 1A–1C.4: Research through readiness gate (no chunking/RAG/writer). */
export async function runResearchSubgraphPhase1A(projectId: string): Promise<void> {
  const project = await prisma.generationV2Project.findUnique({ where: { id: projectId } });
  if (!project) throw new Error(`Project not found: ${projectId}`);

  await generationV2ProjectRepo.updateStatus(projectId, "researching", 5);
  await generationV2EventRepo.append(projectId, "ResearchStarted", { topic: project.topic });

  const workflow = await prisma.generationV2WorkflowInstance.findUnique({ where: { projectId } });
  if (!workflow) throw new Error("Workflow instance missing");

  try {
    const taxonomy = await runTaxonomy(projectId, project.topic);
    await generationV2ProjectRepo.updateStatus(projectId, "researching", 15);
    await generationV2EventRepo.append(projectId, "TaxonomyCompleted", { domain: taxonomy.domain });

    const card = await runResearchCard(projectId, project.topic, taxonomy);
    await generationV2ProjectRepo.updateStatus(projectId, "researching", 30);

    const ontology = await runOntology(projectId, project.topic, card);
    await generationV2ProjectRepo.updateStatus(projectId, "researching", 45);

    const conceptGraph = await runConceptGraph(projectId, card, ontology);
    await generationV2ProjectRepo.updateStatus(projectId, "researching", 60);

    const searchGraph = await runSearchGraph(projectId, card, conceptGraph);
    await generationV2ProjectRepo.updateStatus(projectId, "researching", 75);

    const searchPlan = await runSearchPlanner(projectId, card, searchGraph, env.genMinSources);
    await generationV2ProjectRepo.updateStatus(projectId, "researching", 88);

    let researchMemory = buildResearchMemory({
      taxonomy,
      researchCard: card,
      ontology,
      conceptGraph,
      searchGraph,
      searchPlan,
    });

    await runSourceDiscoveryPhase1B1(projectId, {
      topic: project.topic,
      domain: taxonomy.domain,
      researchCard: card,
      searchPlan,
      researchMemory,
    });

    researchMemory = await reloadResearchMemory(projectId, researchMemory);

    let verificationReport = await runSourceVerificationPhase1B2(projectId);
    researchMemory = await reloadResearchMemory(projectId, researchMemory);

    let pipelineStats = await runPostVerifyKnowledgePipeline(projectId);
    researchMemory = await reloadResearchMemory(projectId, researchMemory);

    let readinessResult: ResearchReadinessResult = await runResearchReadinessPhase1C4(projectId, 0);
    researchMemory = await reloadResearchMemory(projectId, researchMemory);

    let retryCount = 0;
    while (!readinessResult.decision.proceed && retryCount < MAX_READINESS_RETRIES) {
      retryCount += 1;
      const action = readinessResult.decision.action;

      await generationV2EventRepo.append(projectId, "ResearchReadinessRetry", {
        action,
        attempt: retryCount,
        score: readinessResult.metrics.readinessScore,
      });

      if (action === "retry_discovery") {
        await runSourceDiscoveryPhase1B1(projectId, {
          topic: project.topic,
          domain: taxonomy.domain,
          researchCard: card,
          searchPlan,
          researchMemory,
        });
        researchMemory = await reloadResearchMemory(projectId, researchMemory);
        verificationReport = await runSourceVerificationPhase1B2(projectId);
      } else {
        verificationReport = await runSourceVerificationPhase1B2(projectId);
      }

      researchMemory = await reloadResearchMemory(projectId, researchMemory);
      pipelineStats = await runPostVerifyKnowledgePipeline(projectId);
      researchMemory = await reloadResearchMemory(projectId, researchMemory);
      readinessResult = await runResearchReadinessPhase1C4(projectId, retryCount);
      researchMemory = await reloadResearchMemory(projectId, researchMemory);
    }

    const { knowledgeStats, normalizationStats, evidencePackStats } = pipelineStats;
    const sourceCount = await prisma.generationV2Source.count({ where: { projectId } });

    await prisma.generationV2ResearchCard.upsert({
      where: { projectId },
      create: {
        projectId,
        version: 1,
        cardJson: card as object,
        ontologyJson: ontology as object,
        conceptGraphJson: conceptGraph as object,
        searchGraphJson: searchGraph as object,
        researchMemoryJson: researchMemory as object,
      },
      update: {
        version: 1,
        cardJson: card as object,
        ontologyJson: ontology as object,
        conceptGraphJson: conceptGraph as object,
        searchGraphJson: searchGraph as object,
        researchMemoryJson: researchMemory as object,
      },
    });

    await prisma.generationV2Project.update({
      where: { id: projectId },
      data: { domain: taxonomy.domain },
    });

    await prisma.generationV2WorkflowInstance.update({
      where: { id: workflow.id },
      data: {
        currentState: "plan_ready",
        stateJson: {
          completedNodes: {
            "node.research.search_plan": { status: "success", at: new Date().toISOString() },
            "node.research.source_discovery": { status: "success", at: new Date().toISOString() },
            "node.research.source_verify": { status: "success", at: new Date().toISOString() },
            "node.knowledge.build_store": { status: "success", at: new Date().toISOString() },
            "node.knowledge.normalize": { status: "success", at: new Date().toISOString() },
            "node.knowledge.evidence_packs": { status: "success", at: new Date().toISOString() },
            "node.research.readiness": {
              status: readinessResult.decision.proceed ? "success" : "warning",
              at: new Date().toISOString(),
              score: readinessResult.metrics.readinessScore,
              decision: readinessResult.decision.action,
            },
          },
          checkpoint: "after.research_readiness",
          readinessRetries: retryCount,
        },
      },
    });

    await prisma.generationV2Checkpoint.create({
      data: {
        workflowInstanceId: workflow.id,
        name: "after.research_readiness",
        blobJson: {
          researchMemory,
          cardVersion: 1,
          sourceCount,
          verificationReport,
          knowledgeStats,
          normalizationStats,
          evidencePackStats,
          readinessReport: readinessResult.report,
          readinessMetrics: readinessResult.metrics,
          readinessDecision: readinessResult.decision,
          readinessRetries: retryCount,
        } as object,
      },
    });

    await generationV2ProjectRepo.updateStatus(projectId, "plan_ready", 15);
    await generationV2EventRepo.append(projectId, "ResearchCompleted", {
      domain: taxonomy.domain,
      cardVersion: 1,
      phase: "1A+1B.1+1B.2+1C.1+1C.2+1C.3+1C.4",
      sourceCount,
      verifiedCount: verificationReport.verified,
      verificationSuccessRate: verificationReport.successRate,
      knowledgeObjects: knowledgeStats.knowledgeObjects,
      claimsExtracted: knowledgeStats.claims,
      mergedClaims: normalizationStats.mergedClaims,
      canonicalEntities: normalizationStats.canonicalEntities,
      contradictions: normalizationStats.contradictions,
      evidencePackCount: evidencePackStats.packCount,
      knowledgeCompleteness: evidencePackStats.knowledgeCompleteness,
      readinessScore: readinessResult.metrics.readinessScore,
      readinessPassed: readinessResult.metrics.passed,
      readinessDecision: readinessResult.decision.action,
      readinessRetries: retryCount,
    });

    logger.info(
      `[gen-v2] research pipeline done project=${projectId} readiness=${readinessResult.metrics.readinessScore} decision=${readinessResult.decision.action} retries=${retryCount}`
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await generationV2ProjectRepo.updateStatus(projectId, "research_failed", 0);
    await prisma.generationV2Project.update({
      where: { id: projectId },
      data: { errorText: message, status: "error" },
    });
    await generationV2EventRepo.append(projectId, "WorkflowError", { message, phase: "1C.4" });
    throw err;
  }
}

export async function getResearchCardResponse(projectId: string): Promise<ResearchCardApiResponse> {
  const project = await prisma.generationV2Project.findUnique({
    where: { id: projectId },
    include: { researchCard: true },
  });
  if (!project) throw new Error("Project not found");

  const rc = project.researchCard;
  const memory = rc?.researchMemoryJson as import("../shared/types/research.types").ResearchMemory | null;

  let status: ResearchCardApiResponse["status"] = "building";
  if (rc?.approvedAt) status = "approved";
  else if (["plan_ready", "awaiting_approval"].includes(project.status) && rc?.cardJson) status = "ready";
  else if (project.status === "researching") status = "building";

  const sourceCount = await prisma.generationV2Source.count({ where: { projectId } });
  const sources = await prisma.generationV2Source.findMany({
    where: { projectId },
    select: { scoresJson: true },
    take: 200,
  });
  const scores = sources
    .map((s) => (s.scoresJson as { discoveryScore?: number } | null)?.discoveryScore)
    .filter((n): n is number => typeof n === "number");
  const avgScore = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;

  return {
    card: (rc?.cardJson as ResearchCardApiResponse["card"]) ?? null,
    ontology: (rc?.ontologyJson as ResearchCardApiResponse["ontology"]) ?? null,
    conceptGraph: (rc?.conceptGraphJson as ResearchCardApiResponse["conceptGraph"]) ?? null,
    searchGraph: (rc?.searchGraphJson as ResearchCardApiResponse["searchGraph"]) ?? null,
    searchPlan: memory?.searchPlan ?? null,
    status,
    sourcesPreview: { count: sourceCount, avgScore: avgScore != null ? Math.round(avgScore) : null },
  };
}

export async function approveResearchCard(projectId: string): Promise<void> {
  const rc = await prisma.generationV2ResearchCard.findUnique({ where: { projectId } });
  if (!rc?.cardJson) throw new Error("Research card not ready");

  const memory = rc.researchMemoryJson as Record<string, unknown> | null;
  const frozenMemory = memory
    ? { ...memory, frozenAt: new Date().toISOString() }
    : { frozenAt: new Date().toISOString() };

  const card = rc.cardJson as Record<string, unknown>;
  await prisma.generationV2ResearchCard.update({
    where: { projectId },
    data: {
      approvedAt: new Date(),
      researchMemoryJson: frozenMemory as object,
      cardJson: { ...card, approvedAt: new Date().toISOString() } as object,
    },
  });

  await generationV2EventRepo.append(projectId, "ResearchCardApproved", { version: rc.version });
}

export async function updateResearchCard(projectId: string, patch: Partial<ResearchCard>): Promise<number> {
  const rc = await prisma.generationV2ResearchCard.findUnique({ where: { projectId } });
  if (!rc?.cardJson) throw new Error("Research card not found");

  const project = await prisma.generationV2Project.findUnique({ where: { id: projectId } });
  if (!project || !["plan_ready", "awaiting_approval", "researching"].includes(project.status)) {
    throw new Error("Research card cannot be edited in current status");
  }

  const merged = mergeResearchCardEdits(rc.cardJson as ResearchCard, patch);
  const nextVersion = rc.version + 1;
  const memory = (rc.researchMemoryJson ?? {}) as Record<string, unknown>;

  await prisma.generationV2ResearchCard.update({
    where: { projectId },
    data: {
      version: nextVersion,
      cardJson: merged as object,
      researchMemoryJson: { ...memory, researchCard: merged } as object,
    },
  });

  return nextVersion;
}
