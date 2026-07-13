// @ts-nocheck
import prisma from "../../../lib/prisma";
import { logger } from "../../../lib/logger";
import { generationV2EventRepo, generationV2ProjectRepo } from "../shared/repositories/prisma.repositories";
import type {
  ExtractionContext,
  KnowledgeIngestStats,
  KnowledgeListResponse,
  KnowledgeMetricsResponse,
  SourceIngestInput,
} from "../shared/types/knowledge.types";
import type { ResearchCard, ResearchMemory } from "../shared/types/research.types";
import { buildKnowledgeObject } from "./knowledge-builder";
import { computeKnowledgeMetrics } from "./knowledge-metrics";
import { INGEST_BATCH_SIZE } from "./knowledge-constants";
import { listKnowledgeObjectRows, persistKnowledgeObject, getKnowledgeObjectBySourceId } from "./knowledge-store";

function toIngestInput(row: {
  id: string;
  projectId: string;
  title: string;
  authors: string[];
  year: number | null;
  publisher: string | null;
  url: string | null;
  provider: string;
  sourceType: string;
  parsedExcerpt: string | null;
  verification: string;
  verificationV2: unknown;
  scoresJson: unknown;
  userExcluded: boolean;
}): SourceIngestInput {
  return { ...row };
}

export async function runKnowledgeExtractionPhase1C1(projectId: string): Promise<KnowledgeIngestStats> {
  const project = await prisma.generationV2Project.findUnique({ where: { id: projectId } });
  if (!project) throw new Error(`Project not found: ${projectId}`);

  await generationV2EventRepo.append(projectId, "KnowledgeIngestStarted", {});

  const rc = await prisma.generationV2ResearchCard.findUnique({ where: { projectId } });
  const card = rc?.cardJson as ResearchCard | undefined;
  const ctx: ExtractionContext = {
    topic: project.topic,
    domain: project.domain ?? card?.domain ?? "general",
    keyConcepts: card?.keyConcepts ?? [],
  };

  const sources = await prisma.generationV2Source.findMany({
    where: {
      projectId,
      verification: "verified",
      userExcluded: false,
    },
    orderBy: { createdAt: "asc" },
  });

  const started = Date.now();
  let failed = 0;

  for (let i = 0; i < sources.length; i += INGEST_BATCH_SIZE) {
    const batch = sources.slice(i, i + INGEST_BATCH_SIZE);
    await Promise.all(
      batch.map(async (row) => {
        try {
          const object = buildKnowledgeObject(toIngestInput(row), ctx);
          await persistKnowledgeObject(object);
        } catch (err) {
          failed++;
          logger.warn(`[gen-v2] knowledge ingest failed source=${row.id}: ${err instanceof Error ? err.message : err}`);
        }
      })
    );
  }

  const durationMs = Date.now() - started;
  const metrics = await computeKnowledgeMetrics(projectId);
  const skipped = await prisma.generationV2Source.count({
    where: { projectId, verification: { not: "verified" } },
  });

  const stats: KnowledgeIngestStats = {
    knowledgeObjects: metrics.knowledgeObjects,
    claims: metrics.claims,
    entities: metrics.entities,
    concepts: metrics.concepts,
    relations: metrics.relations,
    evidence: metrics.evidence,
    skipped,
    failed,
    durationMs,
    avgClaimsPerSource: metrics.avgClaimsPerSource,
  };

  const memory = (rc?.researchMemoryJson ?? {}) as ResearchMemory;
  await prisma.generationV2ResearchCard.update({
    where: { projectId },
    data: {
      researchMemoryJson: {
        ...memory,
        knowledgeIngestStats: stats,
      } as object,
    },
  });

  await generationV2EventRepo.append(projectId, "KnowledgeIngestCompleted", stats);
  logger.info(
    `[gen-v2] knowledge 1C.1 project=${projectId} objects=${stats.knowledgeObjects} claims=${stats.claims} entities=${stats.entities} relations=${stats.relations} ms=${durationMs}`
  );

  return stats;
}

export async function getKnowledgeListResponse(projectId: string): Promise<KnowledgeListResponse> {
  const project = await prisma.generationV2Project.findUnique({ where: { id: projectId } });
  if (!project) throw new Error("Project not found");

  const rows = await listKnowledgeObjectRows(projectId);
  const pendingIngest = await prisma.generationV2Source.count({
    where: { projectId, verification: "verified", userExcluded: false, knowledgeObject: null },
  });

  let status: KnowledgeListResponse["status"] = "ready";
  if (!rows.length && pendingIngest === 0) status = "empty";
  else if (pendingIngest > 0 && project.status === "researching") status = "ingesting";
  else if (pendingIngest > 0 && !rows.length) status = "pending";

  const metrics = rows.length ? await computeKnowledgeMetrics(projectId) : null;

  return {
    items: rows.map((r) => {
      const meta = r.metadata as { claimCount?: number; entityCount?: number; conceptCount?: number; relationCount?: number; evidenceCount?: number } | null;
      const scores = (r.source.scoresJson ?? {}) as Record<string, number>;
      return {
        id: r.id,
        sourceId: r.sourceId,
        sourceTitle: r.source.title,
        summary: r.summary,
        status: r.status,
        sourceScore: scores.sourceScore ?? scores.finalSourceScore ?? 0,
        claimCount: meta?.claimCount ?? 0,
        entityCount: meta?.entityCount ?? 0,
        conceptCount: meta?.conceptCount ?? 0,
        relationCount: meta?.relationCount ?? 0,
        evidenceCount: meta?.evidenceCount ?? 0,
        ingestedAt: r.ingestedAt.toISOString(),
      };
    }),
    status,
    metrics,
  };
}

export async function getKnowledgeMetricsResponse(projectId: string): Promise<KnowledgeMetricsResponse> {
  return computeKnowledgeMetrics(projectId);
}

export async function getKnowledgeDetailResponse(projectId: string, sourceId: string) {
  const object = await getKnowledgeObjectBySourceId(projectId, sourceId);
  if (!object) throw new Error("Knowledge object not found");
  return { object };
}

export { computeKnowledgeMetrics };
