// @ts-nocheck
import { Telegraf } from "telegraf";
import { message } from "telegraf/filters";
import { logger } from "./lib/logger";
import { createOrder } from "./services/orders.service";
import type { ProcessMode } from "@prisma/client";

const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) {
  logger.error("TELEGRAM_BOT_TOKEN не задан — бот не запущен");
  process.exit(1);
}

const ALLOWED = /\.(docx|pdf|doc)$/i;
const MODE_HINT =
  "Режим в подписи: uniqueness | deai | full | check_only (по умолчанию full). check_only — только проверка.";

const bot = new Telegraf(token);

bot.start((ctx) =>
  ctx.reply(
    "Привет! Пришлите документ (.docx/.pdf/.doc) — я повышу уникальность и пришлю переработанный файл с подробным отчётом.\n\n" +
      MODE_HINT
  )
);

bot.help((ctx) => ctx.reply(`Пришлите файл .docx/.pdf/.doc.\n${MODE_HINT}`));

function parseMode(caption?: string): ProcessMode {
  const c = (caption || "").toLowerCase();
  if (c.includes("check_only") || c.includes("check-only") || c.includes("только проверка")) {
    return "check_only";
  }
  if (c.includes("uniqueness")) return "uniqueness";
  if (c.includes("deai")) return "deai";
  return "full";
}

bot.on(message("document"), async (ctx) => {
  const doc = ctx.message.document;
  const name = doc.file_name || "document.docx";
  if (!ALLOWED.test(name)) {
    await ctx.reply("Поддерживаются только файлы .docx, .pdf, .doc");
    return;
  }
  if (doc.file_size && doc.file_size > 50 * 1024 * 1024) {
    await ctx.reply("Максимальный размер файла — 50 МБ");
    return;
  }

  try {
    await ctx.reply("Принял документ, начинаю обработку. Пришлю результат, как будет готово ⏳");
    const link = await ctx.telegram.getFileLink(doc.file_id);
    const resp = await fetch(link.toString());
    const buffer = Buffer.from(await resp.arrayBuffer());
    const ext = (name.split(".").pop() || "docx").toLowerCase();

    await createOrder({
      buffer,
      fileName: name,
      fileType: ext,
      fileSize: buffer.length,
      mode: parseMode(ctx.message.caption),
      source: "telegram",
      tgChatId: String(ctx.chat.id),
    });
  } catch (e) {
    logger.error("Ошибка обработки документа из Telegram", e);
    await ctx.reply("Не удалось принять файл. Попробуйте ещё раз.");
  }
});

bot.launch().then(() => logger.info("Telegram-бот запущен"));

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
