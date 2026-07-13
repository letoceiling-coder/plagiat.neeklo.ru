// @ts-nocheck
import prisma from "../../../lib/prisma";
import { logger } from "../../../lib/logger";
import { generationV2EventRepo, generationV2ProjectRepo } from "../shared/repositories/prisma.repositories";
import type { ResearchCard, ResearchMemory } from "../shared/types/research.types";
import type { EvidencePackV2 } from "../shared/types/evidence-pack.types";
import type {
  ChapterPlanV2,
  CriticReport,
  PlanningApiResponse,
  PlanningMetrics,
  PlanningResult,
  PlanningValidationReport,
  VkrOutlineV2,
} from "../shared/types/planning.types";
import type { KnowledgeGraphSnapshot } from "../knowledge/normalization/knowledge-graph-builder";
import { approveOutline, isOutlineApproved } from "./outline-approval";
import { runPlanningPipeline } from "./planning-pipeline";
import type { PlanningLoadResult } from "../shared/types/planning.types";

export interface ProjectPlanningMemory {
  planningOutline?: VkrOutlineV2;
  planningMetrics?: PlanningMetrics;
  planningValidation?: PlanningValidationReport;
  outlineValidation?: PlanningResult["outlineValidation"];
  criticHistory?: CriticReport[];
  planningCompletedAt?: string;
}

async function loadPlanningData(projectId: string): Promise<PlanningLoadResult> {
  const [project, rc, packs, graph, sources, claims, concepts, entities] = await Promise.all([
    prisma.generationV2Project.findUnique({ where: { id: projectId } }),
    prisma.generationV2ResearchCard.findUnique({ where: { projectId } }),
    prisma.generationV2EvidencePack.findMany({ where: { projectId } }),
    prisma.generationV2KnowledgeGraph.findUnique({ where: { projectId } }),
    prisma.generationV2Source.findMany({
      where: { projectId, verification: "verified", userExcluded: false },
      select: { id: true, title: true, provider: true },
    }),
    prisma.generationV2Claim.findMany({
      where: { projectId, origin: "source", status: "active" },
      select: { id: true, text: true },
      take: 200,
    }),
    prisma.generationV2Concept.findMany({
      where: { projectId },
      select: { id: true, label: true },
      take: 80,
    }),
    prisma.generationV2Entity.findMany({
      where: { projectId, status: "active" },
      select: { id: true, label: true },
      take: 80,
    }),
  ]);

  if (!project) throw new Error("Project not found");
  if (!rc?.cardJson) throw new Error("Research card not found — complete research pipeline first");

  const memory = (rc.researchMemoryJson ?? {}) as ResearchMemory;
  const evidencePacks = packs.map((p) => p.packJson as EvidencePackV2);
  const topicPack = evidencePacks.find((p) => p.packType === "topic") ?? null;

  const readinessReport = memory.researchReadinessReport;
  const readinessScore = readinessReport?.readinessScore ?? memory.researchReadinessMetrics?.readinessScore ?? 0;
  const readinessPassed = readinessReport?.passed ?? memory.researchReadinessMetrics?.passed ?? false;
  const chapterReadiness = readinessReport?.chapterReadiness ?? [];

  return {
    projectId,
    topic: project.topic,
    domain: project.domain,
    card: rc.cardJson as ResearchCard,
    memory,
    graph: graph?.graphJson ? (graph.graphJson as KnowledgeGraphSnapshot) : null,
    evidencePacks,
    topicPack,
    readinessScore,
    readinessPassed,
    chapterReadiness,
    sources,
    claims,
    concepts,
    entities,
  };
}

async function persistPlanning(projectId: string, result: PlanningResult, outlineVersion: number) {
  await prisma.$transaction(async (tx) => {
    await tx.generationV2ChapterPlan.deleteMany({ where: { projectId } });
    await tx.generationV2Section.deleteMany({ where: { projectId } });

    for (const plan of result.chapterPlans) {
      const row = await tx.generationV2ChapterPlan.create({
        data: {
          projectId,
          chapterNum: plan.chapterNum,
          planJson: plan as object,
          status: plan.status,
          outlineVersion,
          memoryJson: {
            readinessScore: plan.readinessScore,
            evidencePackId: plan.evidencePackId,
          } as object,
        },
      });

      let sortOrder = plan.chapterNum * 10;
      for (const sec of plan.sections) {
        await tx.generationV2Section.create({
          data: {
            projectId,
            chapterPlanId: row.id,
            kind: "section",
            chapterNum: plan.chapterNum,
            sectionNum: parseInt(sec.sectionNum.split(".")[1] ?? "0", 10) || null,
            sortOrder: sortOrder++,
            title: `${sec.sectionNum} ${sec.title}`,
            targetWords: sec.targetWords,
            status: "pending",
            memorySnapshot: sec as object,
          },
        });
      }

      await tx.generationV2Section.create({
        data: {
          projectId,
          chapterPlanId: row.id,
          kind: "chapter_summary",
          chapterNum: plan.chapterNum,
          sectionNum: null,
          sortOrder: sortOrder++,
          title: `Выводы по главе ${plan.chapterNum}`,
          targetWords: 650,
          status: "pending",
        },
      });
    }

    const introWords = Math.round((result.outline.introduction.targetPages ?? 3) * 450);
    await tx.generationV2Section.create({
      data: {
        projectId,
        kind: "introduction",
        chapterNum: null,
        sectionNum: null,
        sortOrder: 0,
        title: result.outline.introduction.title,
        targetWords: introWords,
        status: "pending",
      },
    });

    const conclWords = Math.round((result.outline.conclusion.targetPages ?? 4) * 450);
    await tx.generationV2Section.create({
      data: {
        projectId,
        kind: "conclusion",
        chapterNum: null,
        sectionNum: null,
        sortOrder: 100,
        title: result.outline.conclusion.title,
        targetWords: conclWords,
        status: "pending",
      },
    });

    await tx.generationV2Section.create({
      data: {
        projectId,
        kind: "bibliography",
        chapterNum: null,
        sectionNum: null,
        sortOrder: 101,
        title: result.outline.bibliography.title,
        targetWords: 800,
        status: "pending",
      },
    });

    const mem: ProjectPlanningMemory = {
      planningOutline: result.outline,
      planningMetrics: result.metrics,
      planningValidation: result.validation,
      outlineValidation: result.outlineValidation,
      criticHistory: result.criticHistory,
      planningCompletedAt: new Date().toISOString(),
    };

    await tx.generationV2ProjectMemory.upsert({
      where: { projectId },
      create: { projectId, version: outlineVersion, memoryJson: mem as object },
      update: { version: outlineVersion, memoryJson: mem as object },
    });
  });
}

export async function computePlanning(projectId: string): Promise<PlanningResult> {
  const load = await loadPlanningData(projectId);
  return runPlanningPipeline(load);
}

export async function runPlanningPhase2A(projectId: string): Promise<PlanningResult> {
  const started = Date.now();
  await generationV2ProjectRepo.updateStatus(projectId, "planning", 20);
  await generationV2EventRepo.append(projectId, "PlanningStarted", { phase: "2A" });

  const load = await loadPlanningData(projectId);
  const result = runPlanningPipeline(load);
  const outlineVersion = result.outline.version ?? 1;

  await persistPlanning(projectId, result, outlineVersion);

  const workflow = await prisma.generationV2WorkflowInstance.findUnique({ where: { projectId } });
  if (workflow) {
    await prisma.generationV2WorkflowInstance.update({
      where: { id: workflow.id },
      data: {
        currentState: "plan_ready",
        stateJson: {
          ...(typeof workflow.stateJson === "object" && workflow.stateJson ? workflow.stateJson : {}),
          checkpoint: "after.planning",
          completedNodes: {
            ...((workflow.stateJson as { completedNodes?: Record<string, unknown> })?.completedNodes ?? {}),
            "node.plan.outline_planner": { status: "success", at: new Date().toISOString() },
            "node.plan.outline_critic": { status: "success", at: new Date().toISOString() },
            "node.plan.outline_revision": { status: "success", at: new Date().toISOString() },
            "node.plan.outline_validator": { status: "success", at: new Date().toISOString() },
            "node.plan.chapter_planner": { status: "success", at: new Date().toISOString() },
            "node.plan.section_planner": { status: "success", at: new Date().toISOString() },
          },
          outlineScore: result.metrics.outlineScore,
        },
      },
    });

    await prisma.generationV2Checkpoint.create({
      data: {
        workflowInstanceId: workflow.id,
        name: "after.planning",
        blobJson: {
          outline: result.outline,
          metrics: result.metrics,
          chapterPlans: result.chapterPlans,
          validation: result.validation,
        } as object,
      },
    });
  }

  await generationV2ProjectRepo.updateStatus(projectId, "plan_ready", 25);
  await generationV2EventRepo.append(projectId, "PlanningCompleted", {
    phase: "2A",
    outlineScore: result.metrics.outlineScore,
    chapterPlans: result.chapterPlans.length,
    durationMs: Date.now() - started,
  });

  logger.info(
    `[gen-v2] planning 2A project=${projectId} outlineScore=${result.metrics.outlineScore} chapters=${result.chapterPlans.length}`
  );

  return result;
}

export async function approvePlanningOutline(projectId: string): Promise<VkrOutlineV2> {
  const mem = await prisma.generationV2ProjectMemory.findUnique({ where: { projectId } });
  const stored = (mem?.memoryJson ?? {}) as ProjectPlanningMemory;
  if (!stored.planningOutline) throw new Error("Outline not found");

  const outline = approveOutline(stored.planningOutline);
  await prisma.generationV2ProjectMemory.update({
    where: { projectId },
    data: {
      memoryJson: {
        ...stored,
        planningOutline: outline,
        planningMetrics: stored.planningMetrics
          ? { ...stored.planningMetrics, approvalStatus: "approved" as const }
          : stored.planningMetrics,
      } as object,
    },
  });

  await prisma.generationV2ChapterPlan.updateMany({
    where: { projectId },
    data: { status: "approved" },
  });

  await generationV2EventRepo.append(projectId, "PlanningApproved", { outlineVersion: outline.version });
  return outline;
}

async function readPlanningMemory(projectId: string): Promise<ProjectPlanningMemory> {
  const mem = await prisma.generationV2ProjectMemory.findUnique({ where: { projectId } });
  return (mem?.memoryJson ?? {}) as ProjectPlanningMemory;
}

export async function getPlanningResponse(projectId: string): Promise<PlanningApiResponse> {
  const project = await prisma.generationV2Project.findUnique({
    where: { id: projectId },
    include: { researchCard: true, chapterPlans: { orderBy: { chapterNum: "asc" } } },
  });
  if (!project) throw new Error("Project not found");

  const stored = await readPlanningMemory(projectId);
  const card = project.researchCard?.cardJson as ResearchCard | undefined;

  let chapterPlans: ChapterPlanV2[] =
    project.chapterPlans.length > 0
      ? project.chapterPlans.map((r) => r.planJson as ChapterPlanV2)
      : [];

  if (!stored.planningOutline && project.status === "plan_ready") {
    try {
      const computed = await computePlanning(projectId);
      chapterPlans = computed.chapterPlans;
      return buildApiResponse(project.topic, project.status, computed, card);
    } catch {
      /* fall through */
    }
  }

  const status =
    stored.planningOutline?.approvedAt || isOutlineApproved(stored.planningOutline ?? null)
      ? "approved"
      : stored.planningOutline
        ? "ready"
        : project.status === "planning"
          ? "planning"
          : "pending";

  return {
    status,
    outline: stored.planningOutline ?? null,
    chapterPlans,
    metrics: stored.planningMetrics ?? null,
    validation: stored.planningValidation ?? null,
    outlineScore: stored.planningMetrics?.outlineScore ?? stored.outlineValidation?.outlineScore ?? null,
    topic: project.topic,
    researchCardSummary: card
      ? { goal: card.goal, object: card.object, researchQuestions: card.researchQuestions }
      : null,
  };
}

function buildApiResponse(
  topic: string,
  projectStatus: string,
  result: PlanningResult,
  card?: ResearchCard
): PlanningApiResponse {
  return {
    status: result.outline.approvedAt ? "approved" : "ready",
    outline: result.outline,
    chapterPlans: result.chapterPlans,
    metrics: result.metrics,
    validation: result.validation,
    outlineScore: result.metrics.outlineScore,
    topic,
    researchCardSummary: card
      ? { goal: card.goal, object: card.object, researchQuestions: card.researchQuestions }
      : null,
  };
}

export async function getPlanningMetricsResponse(projectId: string): Promise<PlanningMetrics | null> {
  const data = await getPlanningResponse(projectId);
  return data.metrics;
}

export async function getPlanningValidationResponse(projectId: string): Promise<PlanningValidationReport | null> {
  const stored = await readPlanningMemory(projectId);
  return stored.planningValidation ?? null;
}

export { loadPlanningData, type ProjectPlanningMemory };
export { runPlanningPipeline } from "./planning-pipeline";
