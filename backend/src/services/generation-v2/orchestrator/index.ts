// @ts-nocheck
import { logger } from "../../../lib/logger";
import { PIPELINE_VERSION } from "../shared/constants";
import {
  generationV2EventRepo,
  generationV2ProjectRepo,
  generationV2WorkflowRepo,
} from "../shared/repositories/prisma.repositories";
import { enqueueGenerationV2 } from "../../../queue/generation-v2-queue";
import { env } from "../../../config/env";

export interface StartProjectV2Input {
  sessionToken: string;
  topic: string;
  workType?: string;
  targetPages?: number;
  domain?: string;
}

export class GenerationV2Orchestrator {
  /** Phase 0: create project + workflow instance + enqueue stub job. */
  async startProject(input: StartProjectV2Input) {
    const project = await generationV2ProjectRepo.create({
      sessionToken: input.sessionToken,
      topic: input.topic.trim(),
      workType: input.workType ?? "vkr",
      pipelineVersion: PIPELINE_VERSION,
      targetPages: input.targetPages ?? 65,
      domain: input.domain,
      status: "draft",
      expiresAt: new Date(Date.now() + env.fileTtlDays * 86400000),
    });

    await generationV2WorkflowRepo.createForProject(project.id);
    await generationV2EventRepo.append(project.id, "ProjectCreated", {
      pipelineVersion: PIPELINE_VERSION,
    });
    await enqueueGenerationV2(project.id, "workflow.execute");

    logger.info(`[gen-v2] project created id=${project.id}`);
    return project;
  }
}

export const generationV2Orchestrator = new GenerationV2Orchestrator();
