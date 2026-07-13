// @ts-nocheck
import type { GenerationV2Project, GenerationV2Status, Prisma } from "@prisma/client";

export interface GenerationV2ProjectRepository {
  create(data: Prisma.GenerationV2ProjectCreateInput): Promise<GenerationV2Project>;
  findById(id: string): Promise<GenerationV2Project | null>;
  findByIdWithWorkflow(id: string): Promise<
    | (GenerationV2Project & {
        workflow: { id: string; currentState: GenerationV2Status } | null;
        researchCard: { version: number } | null;
        chapterPlans: { outlineVersion: number }[];
        events: { id: string }[];
        metrics: { tokensIn: number; tokensOut: number; costUsd: number; latencyMs: number }[];
      })
    | null
  >;
  updateStatus(id: string, status: GenerationV2Status, progress?: number): Promise<GenerationV2Project>;
}

export interface GenerationV2WorkflowRepository {
  createForProject(projectId: string): Promise<{ id: string; projectId: string }>;
  findByProjectId(projectId: string): Promise<{ id: string; currentState: GenerationV2Status; stateJson: unknown } | null>;
}

export interface GenerationV2EventRepository {
  append(projectId: string, type: string, payload?: unknown): Promise<{ id: string }>;
  listSince(projectId: string, cursor?: string, limit?: number): Promise<{ id: string; type: string; payload: unknown; createdAt: Date }[]>;
}
