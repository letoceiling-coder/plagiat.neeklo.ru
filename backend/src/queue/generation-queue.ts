import { Queue } from "bullmq";
import { redisConnection } from "../lib/redis";

export const GENERATION_QUEUE = "vkr-generation";

export type GenerationJobKind = "research_plan" | "full_generate";

export interface GenerationJobData {
  projectId: string;
  kind: GenerationJobKind;
}

export const generationQueue = new Queue<GenerationJobData, void, string>(GENERATION_QUEUE, {
  connection: redisConnection(),
  defaultJobOptions: {
    attempts: 2,
    backoff: { type: "exponential", delay: 8000 },
    removeOnComplete: 50,
    removeOnFail: 100,
  },
});

export async function enqueueGeneration(projectId: string, kind: GenerationJobKind) {
  return generationQueue.add(kind, { projectId, kind }, { jobId: `${projectId}_${kind}` });
}
