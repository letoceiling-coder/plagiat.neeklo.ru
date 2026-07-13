// @ts-nocheck
import type { GenerationV2Status } from "@prisma/client";
import prisma from "../../../../lib/prisma";
import type {
  GenerationV2EventRepository,
  GenerationV2ProjectRepository,
  GenerationV2WorkflowRepository,
} from "./interfaces";

export class PrismaGenerationV2ProjectRepository implements GenerationV2ProjectRepository {
  create(data: Parameters<typeof prisma.generationV2Project.create>[0]["data"]) {
    return prisma.generationV2Project.create({ data });
  }

  findById(id: string) {
    return prisma.generationV2Project.findUnique({ where: { id } });
  }

  findByIdWithWorkflow(id: string) {
    return prisma.generationV2Project.findUnique({
      where: { id },
      include: {
        workflow: { select: { id: true, currentState: true } },
        researchCard: { select: { version: true } },
        chapterPlans: { select: { outlineVersion: true }, take: 1, orderBy: { chapterNum: "asc" } },
        events: { select: { id: true }, orderBy: { createdAt: "desc" }, take: 1 },
        metrics: { select: { tokensIn: true, tokensOut: true, costUsd: true, latencyMs: true } },
      },
    });
  }

  updateStatus(id: string, status: GenerationV2Status, progress?: number) {
    return prisma.generationV2Project.update({
      where: { id },
      data: { status, ...(progress !== undefined ? { progress } : {}) },
    });
  }
}

export class PrismaGenerationV2WorkflowRepository implements GenerationV2WorkflowRepository {
  async createForProject(projectId: string) {
    return prisma.generationV2WorkflowInstance.create({
      data: { projectId },
      select: { id: true, projectId: true },
    });
  }

  findByProjectId(projectId: string) {
    return prisma.generationV2WorkflowInstance.findUnique({
      where: { projectId },
      select: { id: true, currentState: true, stateJson: true },
    });
  }
}

export class PrismaGenerationV2EventRepository implements GenerationV2EventRepository {
  async append(projectId: string, type: string, payload?: unknown) {
    const row = await prisma.generationV2Event.create({
      data: { projectId, type, payload: payload as object | undefined },
      select: { id: true },
    });
    return row;
  }

  listSince(projectId: string, cursor?: string, limit = 50) {
    return prisma.generationV2Event.findMany({
      where: {
        projectId,
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      orderBy: { createdAt: "asc" },
      take: limit,
      select: { id: true, type: true, payload: true, createdAt: true },
    });
  }
}

export const generationV2ProjectRepo = new PrismaGenerationV2ProjectRepository();
export const generationV2WorkflowRepo = new PrismaGenerationV2WorkflowRepository();
export const generationV2EventRepo = new PrismaGenerationV2EventRepository();
