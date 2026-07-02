import { Queue } from "bullmq";
import { redisConnection } from "../lib/redis";

export const ORDER_QUEUE = "order-processing";

export interface OrderJobData {
  orderId: string;
}

export const orderQueue = new Queue<OrderJobData, void, string>(ORDER_QUEUE, {
  connection: redisConnection(),
  defaultJobOptions: {
    attempts: 2,
    backoff: { type: "exponential", delay: 5000 },
    removeOnComplete: 100,
    removeOnFail: 200,
  },
});

export async function enqueueOrder(orderId: string) {
  return orderQueue.add("process", { orderId }, { jobId: orderId });
}
