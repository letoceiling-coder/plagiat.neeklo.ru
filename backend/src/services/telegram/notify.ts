import { Telegraf } from "telegraf";
import { Input } from "telegraf";
import { logger } from "../../lib/logger";
import { storage } from "../storage";
import type { Order } from "@prisma/client";

let bot: Telegraf | null = null;

function getBot(): Telegraf | null {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return null;
  if (!bot) bot = new Telegraf(token);
  return bot;
}

/*
 * Уведомляет пользователя Telegram о готовности заказа и отправляет файлы.
 * No-op, если бот не сконфигурирован или заказ не из Telegram.
 */
export async function notifyOrderDone(order: Order): Promise<void> {
  if (order.source !== "telegram" || !order.tgChatId) return;
  const tg = getBot();
  if (!tg) return;

  const chatId = order.tgChatId;
  try {
    if (order.status === "error") {
      await tg.telegram.sendMessage(
        chatId,
        `❌ Не удалось обработать «${order.fileName}».\n${order.errorText || ""}`
      );
      return;
    }

    const before = order.scoreBefore ?? 0;
    const after = order.scoreAfter ?? 0;
    await tg.telegram.sendMessage(
      chatId,
      `✅ Готово: «${order.fileName}»\n` +
        `Оригинальность: ${before}% → ${after}%\n` +
        `Отправляю переработанный документ и подробный отчёт.`
    );

    if (order.resultUrl && (await storage.exists(order.resultUrl))) {
      const buf = await storage.read(order.resultUrl);
      await tg.telegram.sendDocument(chatId, Input.fromBuffer(buf, `rewritten_${order.fileName}`));
    }
    if (order.reportDetailedUrl && (await storage.exists(order.reportDetailedUrl))) {
      const buf = await storage.read(order.reportDetailedUrl);
      await tg.telegram.sendDocument(chatId, Input.fromBuffer(buf, "report.pdf"));
    }
  } catch (e) {
    logger.error("Не удалось отправить уведомление в Telegram", e);
  }
}
