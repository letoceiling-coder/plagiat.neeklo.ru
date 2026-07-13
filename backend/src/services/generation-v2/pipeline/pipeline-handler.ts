// @ts-nocheck
import crypto from "crypto";
import { env } from "../../../config/env";
import { logger } from "../../../lib/logger";
import {
  generationV2EventRepo,
  generationV2ProjectRepo,
  generationV2WorkflowRepo,
} from "../shared/repositories/prisma.repositories";
import { PIPELINE_VERSION } from "../shared/constants";
import type { PipelineProgressResponse, PipelineRunRequest, PipelineRunState } from "../shared/types/pipeline.types";
import { runPipelineCoordinator } from "./pipeline-coordinator";
import { loadPipelineState } from "./checkpoint-recovery";
import { createInitialPipelineState } from "./progress-tracker";

async function createPipelineProject(input: PipelineRunRequest): Promise<string> {
  const project = await generationV2ProjectRepo.create({
    sessionToken: input.sessionToken ?? crypto.randomUUID(),
    topic: input.topic.trim(),
    workType: input.workType ?? "vkr",
    pipelineVersion: PIPELINE_VERSION,
    targetPages: input.targetPages ?? 65,
    domain: input.domain,
    status: "draft",
    expiresAt: new Date(Date.now() + env.fileTtlDays * 86400000),
  });
  await generationV2WorkflowRepo.createForProject(project.id);
  await generationV2EventRepo.append(project.id, "PipelineProjectCreated", { phase: "4A" });
  return project.id;
}
export async function runEndToEndPipeline(input: PipelineRunRequest): Promise<{
  projectId: string;
  pipeline: PipelineRunState;
}> {
  const projectId = input.resumeProjectId ?? (await createPipelineProject(input));

  logger.info(`[gen-v2] pipeline 4A start project=${projectId} topic=${input.topic.slice(0, 60)}`);

  const pipeline = await runPipelineCoordinator(projectId, {
    resume: input.resume === true,
    resetMetrics: input.resume !== true,
  });
  return { projectId, pipeline };
}

export async function getPipelineProgressResponse(projectId: string): Promise<PipelineProgressResponse> {
  const existing = await loadPipelineState(projectId);
  if (existing) return { ok: true, projectId, pipeline: existing };
  const project = await generationV2ProjectRepo.findById(projectId);
  const pipeline = createInitialPipelineState(projectId, project?.topic ?? "");
  return { ok: true, projectId, pipeline };
}

export async function getPipelineDocumentResponse(projectId: string) {
  const pipeline = await loadPipelineState(projectId);
  return {
    ok: true,
    projectId,
    document: pipeline?.document ?? null,
    downloadUrl: pipeline?.document?.metadata.docxUrl ?? null,
    metrics: pipeline?.metrics ?? null,
  };
}

/** Resume failed/paused pipeline from last checkpoint. */
export async function resumeEndToEndPipeline(projectId: string): Promise<PipelineRunState> {
  return runPipelineCoordinator(projectId, { resume: true, resetMetrics: false });
}
