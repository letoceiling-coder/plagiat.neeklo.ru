import { Worker } from "bullmq";
import { redisConnection } from "../lib/redis";
import { logger } from "../lib/logger";
import { ORDER_QUEUE, type OrderJobData } from "./queue";
import { processOrder } from "./processor";

export function startWorker(): Worker<OrderJobData, void, string> {
  const worker = new Worker<OrderJobData, void, string>(
    ORDER_QUEUE,
    async (job) => {
      logger.info(`Старт обработки заказа ${job.data.orderId}`);
      await processOrder(job.data.orderId);
    },
    {
      connection: redisConnection(),
      concurrency: 1, // Playwright тяжёлый — обрабатываем по одному
    }
  );

  worker.on("completed", (job) =>
    logger.info(`Заказ ${job.data.orderId} завершён`)
  );
  worker.on("failed", (job, err) =>
    logger.error(`Заказ ${job?.data.orderId} упал: ${err.message}`)
  );

  return worker;
}
