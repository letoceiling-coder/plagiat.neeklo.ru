// @ts-nocheck
import { Worker } from "bullmq";
import { redisConnection } from "../lib/redis";
import { logger } from "../lib/logger";
import { env } from "../config/env";
import { GENERATION_V2_QUEUE, type GenerationV2JobData } from "./generation-v2-queue";
import { generationV2EventRepo } from "../services/generation-v2/shared/repositories/prisma.repositories";

import { workflowExecutor } from "../services/generation-v2/workflow/workflow-executor";
import { bootstrapAgents } from "../services/generation-v2/registry/bootstrap-agents";

/** Phase 1A worker — runs research subgraph (no source discovery). */
export function startGenerationV2Worker(): Worker<GenerationV2JobData> {
  bootstrapAgents();
  const worker = new Worker<GenerationV2JobData>(
    GENERATION_V2_QUEUE,
    async (job) => {
      const { projectId, kind } = job.data;
      logger.info(`[gen-v2] job received project=${projectId} kind=${kind}`);
      await generationV2EventRepo.append(projectId, "WorkflowJobReceived", {
        kind,
        jobId: job.id,
        phase: "1B.1",
      });
      if (kind === "workflow.execute") {
        await workflowExecutor.execute(projectId);
      }
    },
    {
      connection: redisConnection(),
      concurrency: env.genV2WorkerConcurrency,
    }
  );

  worker.on("failed", (job, err) => {
    logger.error(`[gen-v2] job failed id=${job?.id}`, err);
  });

  logger.info(`[gen-v2] worker started queue=${GENERATION_V2_QUEUE}`);
  return worker;
}
