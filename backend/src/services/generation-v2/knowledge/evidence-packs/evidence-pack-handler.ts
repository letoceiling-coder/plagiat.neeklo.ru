// @ts-nocheck
import { randomUUID } from "crypto";
import prisma from "../../../../lib/prisma";
import { logger } from "../../../../lib/logger";
import { generationV2EventRepo } from "../../shared/repositories/prisma.repositories";
import type {
  EvidencePackListResponse,
  EvidencePackMetricsResponse,
  EvidencePackStats,
  EvidencePackV2,
  EvidenceValidationReport,
  PackBuildContext,
} from "../../shared/types/evidence-pack.types";
import type { ResearchCard, ResearchMemory } from "../../shared/types/research.types";
import { buildSourceEvidencePack } from "./evidence-pack-builder";
import { buildTopicEvidencePack } from "./topic-pack-builder";
import { buildChapterEvidencePacks } from "./chapter-pack-builder";
import { analyzeCoverage } from "./coverage-analysis";
import { detectMissingKnowledge } from "./missing-knowledge-detector";
import { buildEvidencePackStats } from "./knowledge-completeness";
import { validateEvidencePacks } from "./evidence-validator";

async function loadPackBuildData(projectId: string) {
  const [project, rc, sources, claims, evidence, entities, concepts, relations, objects] = await Promise.all([
    prisma.generationV2Project.findUnique({ where: { id: projectId } }),
    prisma.generationV2ResearchCard.findUnique({ where: { projectId } }),
    prisma.generationV2Source.findMany({
      where: { projectId, verification: "verified", userExcluded: false },
    }),
    prisma.generationV2Claim.findMany({ where: { projectId, origin: "source", status: "active" } }),
    prisma.generationV2Evidence.findMany({ where: { source: { projectId } } }),
    prisma.generationV2Entity.findMany({ where: { projectId, status: "active" } }),
    prisma.generationV2Concept.findMany({ where: { projectId } }),
    prisma.generationV2Relation.findMany({ where: { projectId } }),
    prisma.generationV2KnowledgeObject.findMany({ where: { projectId } }),
  ]);

  const graph = await prisma.generationV2KnowledgeGraph.findUnique({ where: { projectId } });
  if (!graph) throw new Error("Knowledge graph not built — run normalization first");

  return { project, rc, sources, claims, evidence, entities, concepts, relations, objects, graph };
}

async function persistPacks(projectId: string, packs: EvidencePackV2[], stats: EvidencePackStats, validation: EvidenceValidationReport) {
  await prisma.$transaction(async (tx) => {
    await tx.generationV2EvidencePack.deleteMany({ where: { projectId } });
    for (const pack of packs) {
      await tx.generationV2EvidencePack.create({
        data: {
          id: pack.id,
          projectId,
          packType: pack.packType,
          packKey: pack.packKey,
          topic: pack.topic,
          summary: pack.summary,
          packJson: pack as object,
          confidence: pack.confidence,
          coverage: pack.coverage,
          rankedScore: pack.rankedScore,
          citationsJson: pack.citations as object,
          metadata: { ...pack.metadata, validation: { valid: validation.valid, warnings: validation.warnings.length } },
        },
      });
    }
  });

  const rc = await prisma.generationV2ResearchCard.findUnique({ where: { projectId } });
  const memory = (rc?.researchMemoryJson ?? {}) as ResearchMemory;
  await prisma.generationV2ResearchCard.update({
    where: { projectId },
    data: {
      researchMemoryJson: {
        ...memory,
        evidencePackStats: stats,
        evidencePackValidation: validation,
      } as object,
    },
  });
}

export async function runEvidencePacksPhase1C3(projectId: string): Promise<EvidencePackStats> {
  await generationV2EventRepo.append(projectId, "EvidencePacksStarted", {});

  const data = await loadPackBuildData(projectId);
  if (!data.project) throw new Error("Project not found");

  const card = data.rc?.cardJson as ResearchCard | undefined;
  const ctx: PackBuildContext = {
    projectId,
    topic: data.project.topic,
    domain: data.project.domain ?? card?.domain ?? "general",
    keyConcepts: card?.keyConcepts ?? [],
    tasks: card?.tasks ?? [],
    object: card?.object ?? null,
  };

  const started = Date.now();
  const sourcePacks: EvidencePackV2[] = [];

  for (const src of data.sources) {
    const ko = data.objects.find((o) => o.sourceId === src.id);
    const scores = (src.scoresJson ?? {}) as Record<string, number>;
    const sourceClaims = data.claims.filter((c) => c.sourceId === src.id);
    const sourceEvidence = data.evidence.filter((e) => e.sourceId === src.id);
    const claimIds = new Set(sourceClaims.map((c) => c.id));
    const sourceRelations = data.relations.filter(
      (r) =>
        claimIds.has(r.fromId) ||
        claimIds.has(r.toId) ||
        r.fromId === src.id ||
        r.toId === src.id
    );

    sourcePacks.push(
      buildSourceEvidencePack(ctx, {
        sourceId: src.id,
        sourceTitle: src.title,
        authors: src.authors,
        year: src.year,
        url: src.url,
        sourceScore: scores.sourceScore ?? scores.finalSourceScore ?? 50,
        summary: ko?.summary ?? src.title,
        claims: sourceClaims.map((c) => ({
          id: c.id,
          text: c.text,
          type: c.type,
          confidence: c.confidence,
          sourceId: c.sourceId,
        })),
        evidence: sourceEvidence.map((e) => ({
          id: e.id,
          claimId: e.claimId,
          sourceId: e.sourceId,
          excerpt: e.excerpt,
          matchScore: e.matchScore,
          matchMethod: e.matchMethod,
        })),
        entities: data.entities.slice(0, 12).map((e) => ({ id: e.id, label: e.label, entityType: e.entityType })),
        concepts: data.concepts.slice(0, 8).map((c) => ({ id: c.id, label: c.label, domain: c.domain })),
        relations: sourceRelations.map((r) => ({
          id: r.id,
          fromKind: r.fromKind,
          fromId: r.fromId,
          toKind: r.toKind,
          toId: r.toId,
          relType: r.relType,
          weight: r.weight,
        })),
      })
    );
  }

  const topicPack = buildTopicEvidencePack(ctx, sourcePacks);
  const chapterPacks = buildChapterEvidencePacks(ctx, sourcePacks);
  const allPacks = [...sourcePacks, topicPack, ...chapterPacks];

  const topicCoverage = analyzeCoverage(ctx.keyConcepts, topicPack.claims, topicPack.concepts);
  const missingKnowledge = detectMissingKnowledge(
    ctx,
    topicCoverage,
    allPacks.flatMap((p) => p.claims),
    allPacks.flatMap((p) => p.entities.map((e) => e.label))
  );

  const validSourceIds = new Set(data.sources.map((s) => s.id));
  const validation = validateEvidencePacks(allPacks, validSourceIds);

  const expectedPacks = 1 + 3 + data.sources.length;
  const stats = buildEvidencePackStats({
    packs: allPacks.map((p) => ({ packType: p.packType, confidence: p.confidence, coverage: p.coverage })),
    coverage: topicCoverage.ratio,
    missingKnowledge,
    durationMs: Date.now() - started,
    expectedPacks,
  });

  await persistPacks(projectId, allPacks, stats, validation);

  await generationV2EventRepo.append(projectId, "EvidencePacksReady", stats);
  logger.info(
    `[gen-v2] evidence packs 1C.3 project=${projectId} packs=${stats.packCount} coverage=${stats.coverage} completeness=${stats.knowledgeCompleteness}`
  );

  return stats;
}

export async function getEvidencePackListResponse(projectId: string): Promise<EvidencePackListResponse> {
  const rows = await prisma.generationV2EvidencePack.findMany({
    where: { projectId },
    orderBy: [{ packType: "asc" }, { rankedScore: "desc" }],
  });

  const rc = await prisma.generationV2ResearchCard.findUnique({ where: { projectId } });
  const memory = rc?.researchMemoryJson as ResearchMemory | null;
  const stats = (memory?.evidencePackStats as EvidencePackStats | undefined) ?? null;

  let status: EvidencePackListResponse["status"] = "ready";
  if (!rows.length) status = stats ? "ready" : "empty";

  return {
    items: rows.map((r) => {
      const pack = r.packJson as EvidencePackV2;
      return {
        id: r.id,
        packType: r.packType,
        packKey: r.packKey,
        topic: r.topic,
        summary: r.summary,
        confidence: r.confidence,
        coverage: r.coverage,
        rankedScore: r.rankedScore,
        claimCount: pack.claims?.length ?? 0,
        evidenceCount: pack.evidence?.length ?? 0,
        citationCount: pack.citations?.length ?? 0,
      };
    }),
    status,
    stats,
  };
}

export async function getEvidencePackDetail(projectId: string, packId: string) {
  const row = await prisma.generationV2EvidencePack.findFirst({ where: { id: packId, projectId } });
  if (!row) throw new Error("Evidence pack not found");
  return { pack: row.packJson as EvidencePackV2 };
}

export async function getEvidencePackMetricsResponse(projectId: string): Promise<EvidencePackMetricsResponse> {
  const list = await getEvidencePackListResponse(projectId);
  const stats = list.stats ?? {
    packCount: 0,
    topicPacks: 0,
    chapterPacks: 0,
    sourcePacks: 0,
    coverage: 0,
    avgConfidence: 0,
    knowledgeCompleteness: 0,
    missingKnowledge: [],
    durationMs: 0,
    phase: "1C.3" as const,
  };
  const rows = await prisma.generationV2EvidencePack.findMany({ where: { projectId }, select: { coverage: true } });
  const avgCoverage = rows.length ? rows.reduce((s, r) => s + r.coverage, 0) / rows.length : 0;
  return { ...stats, avgCoverage: Math.round(avgCoverage * 1000) / 1000 };
}

export async function getEvidenceValidationResponse(projectId: string): Promise<EvidenceValidationReport> {
  const rc = await prisma.generationV2ResearchCard.findUnique({ where: { projectId } });
  const memory = rc?.researchMemoryJson as ResearchMemory | null;
  const v = memory?.evidencePackValidation as EvidenceValidationReport | undefined;
  if (!v) throw new Error("Evidence validation not available — run evidence packs build");
  return v;
}