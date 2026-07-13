// @ts-nocheck
import prisma from "../../../../lib/prisma";
import { env } from "../../../../config/env";
import { logger } from "../../../../lib/logger";
import { generationV2EventRepo, generationV2ProjectRepo } from "../../shared/repositories/prisma.repositories";
import type { ResearchCard, ResearchMemory, SearchPlan } from "../../shared/types/research.types";
import type { SourcesListResponse } from "../../shared/types/sources.types";
import { executeSearchPlan, rankingQualityMetrics } from "./search-planner-executor";
import { saveCandidatePool, loadCandidatePool } from "./candidate-pool";
import { companyShortNameRobust, extractResearchObjectRobust } from "../../adapters/empirical.adapter";

export async function runSourceDiscoveryPhase1B1(
  projectId: string,
  input: {
    topic: string;
    domain: string;
    researchCard: ResearchCard;
    searchPlan: SearchPlan;
    researchMemory: ResearchMemory;
  }
): Promise<void> {
  await generationV2EventRepo.append(projectId, "SourceDiscoveryStarted", {});
  await generationV2ProjectRepo.updateStatus(projectId, "researching", 92);

  const researchObject = extractResearchObjectRobust(input.topic);
  const companyQuery = researchObject ? companyShortNameRobust(researchObject) : undefined;

  const result = await executeSearchPlan({
    projectId,
    topic: input.topic,
    domain: input.domain,
    searchPlan: input.searchPlan,
    companyQuery,
  });

  await saveCandidatePool(projectId, result.candidates, result.summary);

  await prisma.generationV2Source.deleteMany({ where: { projectId, verification: "pending" } });

  const toPersist = result.candidates.slice(0, env.genMinSources + 30);
  for (const c of toPersist) {
    await prisma.generationV2Source.create({
      data: {
        projectId,
        provider: c.provider,
        sourceType: c.sourceType,
        title: c.title,
        authors: c.authors,
        year: c.year,
        publisher: c.publisher,
        url: c.url,
        externalId: c.externalId,
        verification: "pending",
        parsedExcerpt: (c.metadata?.excerpt as string | undefined) ?? null,
        scoresJson: {
          discoveryScore: c.discoveryScore,
          relevanceScore: c.relevanceScore,
          rank: c.rank,
          passId: c.passId,
        },
        metadata: c.metadata ?? undefined,
      },
    });
  }

  const quality = rankingQualityMetrics(result.candidates);
  const updatedMemory: ResearchMemory = {
    ...input.researchMemory,
    searchPassStats: result.passStats,
    sourceDiscoverySummary: {
      ...result.summary,
      qualityRatio: quality.qualityRatio,
      aboveThreshold: quality.aboveThreshold,
    },
  };

  await prisma.generationV2ResearchCard.upsert({
    where: { projectId },
    create: {
      projectId,
      version: 1,
      cardJson: input.researchCard as object,
      researchMemoryJson: updatedMemory as object,
    },
    update: {
      researchMemoryJson: updatedMemory as object,
    },
  });

  await generationV2EventRepo.append(projectId, "SourcesReady", {
    count: result.candidates.length,
    avgScore: result.summary.avgScore,
    durationMs: result.summary.durationMs,
    qualityRatio: quality.qualityRatio,
  });

  logger.info(
    `[gen-v2] discovery 1B.1 project=${projectId} candidates=${result.candidates.length} avgScore=${result.summary.avgScore} ms=${result.summary.durationMs}`
  );
}

export async function getSourcesListResponse(projectId: string): Promise<SourcesListResponse> {
  const project = await prisma.generationV2Project.findUnique({ where: { id: projectId } });
  if (!project) throw new Error("Project not found");

  const { candidates, summary } = await loadCandidatePool(projectId);

  if (candidates.length) {
    return {
      items: candidates,
      status: "ready",
      summary,
      minSources: env.genMinSources,
    };
  }

  const dbSources = await prisma.generationV2Source.findMany({
    where: { projectId },
    orderBy: { createdAt: "asc" },
  });

  if (dbSources.length) {
    const items = dbSources.map((s) => {
      const scores = (s.scoresJson ?? {}) as Record<string, number>;
      return {
        provider: s.provider,
        sourceType: s.sourceType,
        title: s.title,
        authors: s.authors,
        year: s.year,
        publisher: s.publisher,
        url: s.url,
        externalId: s.externalId,
        metadata: (s.metadata as Record<string, unknown>) ?? undefined,
        discoveryScore: scores.discoveryScore ?? 0,
        relevanceScore: scores.relevanceScore ?? 0,
        rank: scores.rank ?? 0,
        passId: scores.passId as string | undefined,
      };
    });
    items.sort((a, b) => a.rank - b.rank || b.discoveryScore - a.discoveryScore);
    return { items, status: "ready", summary, minSources: env.genMinSources };
  }

  let status: SourcesListResponse["status"] = "empty";
  if (project.status === "researching") status = "discovering";

  return { items: [], status, summary: null, minSources: env.genMinSources };
}
