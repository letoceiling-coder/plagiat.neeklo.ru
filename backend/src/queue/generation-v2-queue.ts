// @ts-nocheck
import { Queue } from "bullmq";
import { redisConnection } from "../lib/redis";
import { GENERATION_V2_QUEUE } from "../services/generation-v2/shared/constants";

export { GENERATION_V2_QUEUE };

export type GenerationV2JobKind = "workflow.execute";

export interface GenerationV2JobData {
  projectId: string;
  kind: GenerationV2JobKind;
}

export const generationV2Queue = new Queue<GenerationV2JobData, void, string>(GENERATION_V2_QUEUE, {
  connection: redisConnection(),
  defaultJobOptions: {
    attempts: 2,
    backoff: { type: "exponential", delay: 8000 },
    removeOnComplete: 50,
    removeOnFail: 100,
  },
});

export async function enqueueGenerationV2(projectId: string, kind: GenerationV2JobKind) {
  return generationV2Queue.add(kind, { projectId, kind }, { jobId: `${projectId}_${kind}` });
}
