// @ts-nocheck
import prisma from "../../../lib/prisma";
import { logger } from "../../../lib/logger";
import { generationV2EventRepo, generationV2ProjectRepo } from "../shared/repositories/prisma.repositories";
import type { ResearchCard, ResearchMemory } from "../shared/types/research.types";
import type { ChapterPlanV2, SectionPlan, VkrOutlineV2 } from "../shared/types/planning.types";
import type { EvidencePackV2 } from "../shared/types/evidence-pack.types";
import type {
  ChapterWritingPackage,
  WritingApiResponse,
  WritingLoadContext,
  WritingMetrics,
  WritingPreparationResult,
  WritingValidationReport,
} from "../shared/types/writing.types";
import type { KnowledgeGraphSnapshot } from "../knowledge/normalization/knowledge-graph-builder";
import type { ProjectPlanningMemory } from "../planner/planning-handler";
import { runWritingPreparation } from "./writing-package-builder";

export interface ProjectWritingMemory {
  writingReadiness?: WritingPreparationResult["readiness"];
  writingMetrics?: WritingMetrics;
  writingValidation?: WritingValidationReport;
  chapterWritingPackages?: ChapterWritingPackage[];
  writingCompletedAt?: string;
}

async function loadWritingContext(projectId: string): Promise<WritingLoadContext> {
  const [project, rc, pm, packs, graph, chapterPlanRows, sections, claims, evidence, entities, concepts, sources] =
    await Promise.all([
      prisma.generationV2Project.findUnique({ where: { id: projectId } }),
      prisma.generationV2ResearchCard.findUnique({ where: { projectId } }),
      prisma.generationV2ProjectMemory.findUnique({ where: { projectId } }),
      prisma.generationV2EvidencePack.findMany({ where: { projectId } }),
      prisma.generationV2KnowledgeGraph.findUnique({ where: { projectId } }),
      prisma.generationV2ChapterPlan.findMany({ where: { projectId }, orderBy: { chapterNum: "asc" } }),
      prisma.generationV2Section.findMany({ where: { projectId }, orderBy: { sortOrder: "asc" } }),
      prisma.generationV2Claim.findMany({
        where: { projectId, origin: "source", status: "active" },
        select: { id: true, text: true, type: true, confidence: true },
        take: 300,
      }),
      prisma.generationV2Evidence.findMany({
        where: { source: { projectId } },
        select: { id: true, claimId: true, sourceId: true, excerpt: true, matchScore: true },
        take: 300,
      }),
      prisma.generationV2Entity.findMany({
        where: { projectId, status: "active" },
        select: { id: true, label: true, entityType: true },
        take: 100,
      }),
      prisma.generationV2Concept.findMany({
        where: { projectId },
        select: { id: true, label: true },
        take: 100,
      }),
      prisma.generationV2Source.findMany({
        where: { projectId, verification: "verified", userExcluded: false },
        select: { id: true, title: true, authors: true, year: true, url: true },
      }),
    ]);

  if (!project) throw new Error("Project not found");
  if (!rc?.cardJson) throw new Error("Research card missing — run research pipeline first");
  if (chapterPlanRows.length < 3) throw new Error("Chapter plans missing — run planning (2A) first");

  const memJson = (pm?.memoryJson ?? {}) as ProjectPlanningMemory;
  const chapterPlans = chapterPlanRows.map((r) => r.planJson as ChapterPlanV2);

  return {
    projectId,
    topic: project.topic,
    domain: project.domain,
    card: rc.cardJson as ResearchCard,
    researchMemory: (rc.researchMemoryJson ?? {}) as ResearchMemory,
    projectMemoryJson: memJson as Record<string, unknown>,
    outline: memJson.planningOutline ?? null,
    graph: graph?.graphJson ? (graph.graphJson as KnowledgeGraphSnapshot) : null,
    evidencePacks: packs.map((p) => p.packJson as EvidencePackV2),
    chapterPlans,
    sections: sections.map((s) => ({
      id: s.id,
      kind: s.kind,
      chapterNum: s.chapterNum,
      sectionNum: s.sectionNum,
      sortOrder: s.sortOrder,
      title: s.title,
      targetWords: s.targetWords,
      memorySnapshot: (s.memorySnapshot as SectionPlan | null) ?? null,
      chapterPlanId: s.chapterPlanId,
    })),
    claims: claims.map((c) => ({
      id: c.id,
      text: c.text,
      type: c.type ?? undefined,
      confidence: c.confidence ?? undefined,
    })),
    evidence: evidence.map((e) => ({
      id: e.id,
      claimId: e.claimId,
      sourceId: e.sourceId,
      excerpt: e.excerpt,
      rankScore: e.matchScore ?? undefined,
    })),
    entities,
    concepts,
    sources: sources.map((s) => ({
      id: s.id,
      title: s.title,
      authors: (s.authors as string[]) ?? [],
      year: s.year,
      url: s.url,
    })),
  };
}

async function persistWriting(projectId: string, result: WritingPreparationResult) {
  const pm = await prisma.generationV2ProjectMemory.findUnique({ where: { projectId } });
  const existing = (pm?.memoryJson ?? {}) as ProjectPlanningMemory & ProjectWritingMemory;

  await prisma.$transaction(async (tx) => {
    for (const ch of result.chapterPackages) {
      for (const sec of ch.sections) {
        if (!sec.sectionId) continue;
        await tx.generationV2Section.update({
          where: { id: sec.sectionId },
          data: {
            memorySnapshot: {
              ...(sec.sectionPlan ?? {}),
              writingPackage: sec,
            } as object,
          },
        });
      }
    }

    await tx.generationV2ProjectMemory.upsert({
      where: { projectId },
      create: {
        projectId,
        version: existing.planningMetrics?.outlineVersion ?? 1,
        memoryJson: {
          ...existing,
          writingReadiness: result.readiness,
          writingMetrics: result.metrics,
          writingValidation: result.validation,
          chapterWritingPackages: result.chapterPackages,
          writingCompletedAt: new Date().toISOString(),
        } as object,
      },
      update: {
        memoryJson: {
          ...existing,
          writingReadiness: result.readiness,
          writingMetrics: result.metrics,
          writingValidation: result.validation,
          chapterWritingPackages: result.chapterPackages,
          writingCompletedAt: new Date().toISOString(),
        } as object,
      },
    });
  });
}

export async function computeWritingPreparation(projectId: string): Promise<WritingPreparationResult> {
  const ctx = await loadWritingContext(projectId);
  return runWritingPreparation(ctx);
}

export async function runWritingPreparationPhase2B(projectId: string): Promise<WritingPreparationResult> {
  const started = Date.now();
  await generationV2EventRepo.append(projectId, "WritingPreparationStarted", { phase: "2B" });

  const result = await computeWritingPreparation(projectId);
  await persistWriting(projectId, result);

  const workflow = await prisma.generationV2WorkflowInstance.findUnique({ where: { projectId } });
  if (workflow) {
    await prisma.generationV2WorkflowInstance.update({
      where: { id: workflow.id },
      data: {
        currentState: "plan_ready",
        stateJson: {
          ...(typeof workflow.stateJson === "object" && workflow.stateJson ? workflow.stateJson : {}),
          checkpoint: "after.writing_preparation",
          completedNodes: {
            ...((workflow.stateJson as { completedNodes?: Record<string, unknown> })?.completedNodes ?? {}),
            "node.write.preparation": { status: "success", at: new Date().toISOString() },
          },
          writingReadinessScore: result.readiness.score,
        },
      },
    });

    await prisma.generationV2Checkpoint.create({
      data: {
        workflowInstanceId: workflow.id,
        name: "after.writing_preparation",
        blobJson: {
          readiness: result.readiness,
          metrics: result.metrics,
          chapterPackages: result.chapterPackages.map((c) => ({
            chapterNum: c.chapterNum,
            sections: c.sections.length,
            sizeBytes: c.sizeBytes,
          })),
        } as object,
      },
    });
  }

  await generationV2ProjectRepo.updateStatus(projectId, "plan_ready", 30);
  await generationV2EventRepo.append(projectId, "WritingPreparationCompleted", {
    phase: "2B",
    readinessScore: result.readiness.score,
    sectionPackages: result.metrics.sectionPackages,
    avgPackageSizeBytes: result.metrics.avgPackageSizeBytes,
    durationMs: Date.now() - started,
  });

  logger.info(
    `[gen-v2] writing prep 2B project=${projectId} readiness=${result.readiness.score} packages=${result.metrics.sectionPackages}`
  );

  return result;
}

async function readWritingMemory(projectId: string): Promise<ProjectWritingMemory> {
  const pm = await prisma.generationV2ProjectMemory.findUnique({ where: { projectId } });
  return (pm?.memoryJson ?? {}) as ProjectWritingMemory;
}

export async function getWritingResponse(projectId: string): Promise<WritingApiResponse> {
  const stored = await readWritingMemory(projectId);
  if (stored.chapterWritingPackages?.length) {
    return {
      status: "ready",
      readiness: stored.writingReadiness ?? null,
      chapterPackages: stored.chapterWritingPackages,
      metrics: stored.writingMetrics ?? null,
      validation: stored.writingValidation ?? null,
    };
  }

  try {
    const result = await computeWritingPreparation(projectId);
    return {
      status: "ready",
      readiness: result.readiness,
      chapterPackages: result.chapterPackages,
      metrics: result.metrics,
      validation: result.validation,
    };
  } catch {
    return { status: "pending", readiness: null, chapterPackages: [], metrics: null, validation: null };
  }
}

export async function getWritingReadinessResponse(projectId: string) {
  const data = await getWritingResponse(projectId);
  return data.readiness;
}

export async function getWritingMetricsResponse(projectId: string): Promise<WritingMetrics | null> {
  const data = await getWritingResponse(projectId);
  return data.metrics;
}

export async function getWritingValidationResponse(projectId: string): Promise<WritingValidationReport | null> {
  const stored = await readWritingMemory(projectId);
  return stored.writingValidation ?? null;
}

export async function getChapterWritingPackage(projectId: string, chapterNum: number) {
  const data = await getWritingResponse(projectId);
  return data.chapterPackages.find((c) => c.chapterNum === chapterNum) ?? null;
}

export { loadWritingContext, type ProjectWritingMemory };
