import cron from "node-cron";
import prisma from "../lib/prisma";
import { storage } from "./storage";
import { logger } from "../lib/logger";

/* Удаляет файлы заказов, у которых истёк срок хранения (ТЗ 2.1 — 30 дней). */
export async function cleanupExpiredFiles(): Promise<number> {
  const expired = await prisma.order.findMany({
    where: { expiresAt: { lt: new Date() }, fileUrl: { not: "" } },
  });
  let removed = 0;
  for (const o of expired) {
    for (const key of [
      o.fileUrl,
      o.resultUrl,
      o.reportBeforeUrl,
      o.reportAfterUrl,
      o.reportDetailedUrl,
    ]) {
      if (key) {
        await storage.remove(key);
        removed++;
      }
    }
    await prisma.order.update({
      where: { id: o.id },
      data: {
        fileUrl: "",
        resultUrl: null,
        reportBeforeUrl: null,
        reportAfterUrl: null,
        reportDetailedUrl: null,
      },
    });
  }
  if (removed) logger.info(`Автоочистка: удалено ${removed} файлов`);
  return removed;
}

export function scheduleCleanup() {
  // Каждый день в 03:00
  cron.schedule("0 3 * * *", () => {
    cleanupExpiredFiles().catch((e) => logger.error("Ошибка автоочистки", e));
  });
  logger.info("Запланирована ежедневная автоочистка файлов (03:00)");
}
