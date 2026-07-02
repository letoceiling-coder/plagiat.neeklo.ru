import prisma from "../lib/prisma";
import { logger } from "../lib/logger";
import { storage, orderKey } from "../services/storage";
import { extractDocument, blocksToText } from "../services/extract";
import { rewriteDocument, rewriteUniquenessPass } from "../services/rewrite";
import { generateDocx } from "../services/docxgen";
import { runAntiplagiatCheck, SERVICE_LABEL } from "../services/antiplagiat";
import { buildReportData, renderReportPdf } from "../services/report";
import { getSetting } from "../services/settings.service";
import { env } from "../config/env";
import { notifyOrderDone } from "../services/telegram/notify";
import { fixFilenameEncoding } from "../utils/filename";
import type { BlockRewrite } from "../services/rewrite";
import type { OrderStatus } from "@prisma/client";

async function logStep(
  orderId: string,
  step: string,
  status: "started" | "success" | "error",
  message?: string
) {
  await prisma.queueLog.create({
    data: { orderId, step, status, message: message?.slice(0, 1000) },
  });
}

async function update(
  orderId: string,
  data: Partial<{ status: OrderStatus; progress: number }> & Record<string, unknown>
) {
  await prisma.order.update({ where: { id: orderId }, data: data as never });
}

async function buildFinalReport(
  orderId: string,
  order: { fileName: string; mode: string },
  doc: Awaited<ReturnType<typeof extractDocument>>,
  before: Awaited<ReturnType<typeof runAntiplagiatCheck>>,
  after: Awaited<ReturnType<typeof runAntiplagiatCheck>>,
  rewriteDetails: BlockRewrite[],
  safeFileName: string
) {
  await update(orderId, { status: "generating_report", progress: 92 });
  await logStep(orderId, "report", "started");

  const targetUniqueness = Number(await getSetting("target_uniqueness")) || 80;
  const model = (await getSetting("openrouter_model")) || env.openrouterModel;
  const reportData = buildReportData({
    fileName: safeFileName,
    author: doc.author,
    pages: doc.pages,
    mode: order.mode,
    targetUniqueness,
    providerAntiplagiat: SERVICE_LABEL,
    providerAi: `OpenRouter / ${model}`,
    before,
    after,
    rewriteDetails,
    originalBlocks: doc.blocks,
  });

  let reportDetailedUrl: string | null = null;
  try {
    const pdf = await renderReportPdf(reportData);
    reportDetailedUrl = await storage.save(pdf, orderKey(orderId, "report_detailed.pdf"));
  } catch (e) {
    logger.error("Не удалось отрендерить подробный PDF-отчёт", e);
  }

  await update(orderId, {
    reportDetailedUrl,
    reportData: reportData as never,
    status: "done",
    progress: 100,
  });
  await logStep(orderId, "report", "success");
}

/* Полный конвейер обработки одного заказа (шаги по ТЗ, раздел 3.2). */
export async function processOrder(orderId: string): Promise<void> {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw new Error(`Заказ ${orderId} не найден`);

  const safeFileName = fixFilenameEncoding(order.fileName);
  if (safeFileName !== order.fileName) {
    await prisma.order.update({ where: { id: orderId }, data: { fileName: safeFileName } });
    order.fileName = safeFileName;
  }
  const baseName = safeFileName.replace(/\.[^.]+$/, "");
  const checkOnly = order.mode === "check_only";

  try {
    await update(orderId, { status: "checking_before", progress: 5 });
    await logStep(orderId, "extract", "started");
    const fileBuffer = await storage.read(order.fileUrl);
    const doc = await extractDocument(fileBuffer, order.fileType);
    await prisma.order.update({
      where: { id: orderId },
      data: { pages: doc.pages, author: doc.author ?? order.author },
    });
    await logStep(orderId, "extract", "success", `${doc.blocks.length} блоков, ${doc.pages} стр.`);

    await logStep(orderId, "check_before", "started");
    await update(orderId, { progress: checkOnly ? 40 : 20 });
    const before = await runAntiplagiatCheck({
      text: doc.text,
      blocks: doc.blocks,
      fileBuffer,
      fileName: safeFileName,
      phase: "before",
    });
    let reportBeforeUrl: string | null = null;
    if (before.reportPdf) {
      reportBeforeUrl = await storage.save(before.reportPdf, orderKey(orderId, "report_before.pdf"));
    }
    await update(orderId, {
      scoreBefore: before.originality,
      matchBefore: before.matches,
      citationBefore: before.citations,
      reportBeforeUrl,
      progress: checkOnly ? 70 : 35,
    });
    await logStep(orderId, "check_before", "success", `Оригинальность ${before.originality}%`);

    if (checkOnly) {
      await logStep(orderId, "check_only", "success", "Рерайт пропущен — режим «только проверка»");
      await update(orderId, {
        scoreAfter: before.originality,
        matchAfter: before.matches,
        citationAfter: before.citations,
        reportAfterUrl: reportBeforeUrl,
      });
      await buildFinalReport(orderId, order, doc, before, before, [], safeFileName);
      logger.info(`Заказ ${orderId} (check_only): ${before.originality}%`);
      const finalOrder = await prisma.order.findUnique({ where: { id: orderId } });
      if (finalOrder) await notifyOrderDone(finalOrder);
      return;
    }

    await update(orderId, { status: "rewriting" });
    await logStep(orderId, "rewrite", "started", `Режим: ${order.mode}`);
    const rewrite = await rewriteDocument(doc.blocks, order.mode, (f) => {
      const p = 35 + Math.round(f * 30);
      void update(orderId, { progress: p });
    });
    await logStep(
      orderId,
      "rewrite",
      "success",
      `Переработано блоков: ${rewrite.details.filter((d) => d.changed).length}`
    );

    await update(orderId, { progress: 68 });
    await logStep(orderId, "generate_docx", "started");
    const resultDocx = await generateDocx(rewrite.blocks, {
      title: baseName,
      author: doc.author,
    });
    const resultName = `${baseName}_рерайт.docx`;
    const resultUrl = await storage.save(resultDocx, orderKey(orderId, resultName));
    await update(orderId, { resultUrl, progress: 72 });
    await logStep(orderId, "generate_docx", "success");

    await update(orderId, { status: "checking_after", progress: 78 });
    await logStep(orderId, "check_after", "started");
    let currentBlocks = rewrite.blocks;
    let resultBuffer = resultDocx;
    let after = await runAntiplagiatCheck({
      text: blocksToText(currentBlocks),
      blocks: currentBlocks,
      fileBuffer: resultBuffer,
      fileName: resultName,
      phase: "after",
      previous: before,
    });

    const target = Number(await getSetting("target_uniqueness")) || 80;
    const maxIter = Math.max(0, Number(await getSetting("rewrite_max_iterations")) || 0);
    for (let iter = 1; iter <= maxIter && after.originality < target; iter++) {
      await logStep(orderId, "rewrite_iter", "started", `Итерация ${iter}: ${after.originality}% < ${target}%`);
      const extra = await rewriteUniquenessPass(currentBlocks);
      currentBlocks = extra.blocks;
      rewrite.details.push(...extra.details);
      resultBuffer = await generateDocx(currentBlocks, {
        title: baseName,
        author: doc.author,
      });
      await storage.save(resultBuffer, resultUrl);
      after = await runAntiplagiatCheck({
        text: blocksToText(currentBlocks),
        blocks: currentBlocks,
        fileBuffer: resultBuffer,
        fileName: resultName,
        phase: "after",
        previous: before,
      });
      await logStep(orderId, "rewrite_iter", "success", `Стало ${after.originality}%`);
    }

    let reportAfterUrl: string | null = null;
    if (after.reportPdf) {
      reportAfterUrl = await storage.save(after.reportPdf, orderKey(orderId, "report_after.pdf"));
    }
    await update(orderId, {
      scoreAfter: after.originality,
      matchAfter: after.matches,
      citationAfter: after.citations,
      reportAfterUrl,
      progress: 88,
    });
    await logStep(orderId, "check_after", "success", `Оригинальность ${after.originality}%`);

    await buildFinalReport(orderId, order, doc, before, after, rewrite.details, safeFileName);
    logger.info(`Заказ ${orderId} обработан: ${before.originality}% -> ${after.originality}%`);

    const finalOrder = await prisma.order.findUnique({ where: { id: orderId } });
    if (finalOrder) await notifyOrderDone(finalOrder);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    logger.error(`Ошибка обработки заказа ${orderId}`, e);
    await logStep(orderId, "error", "error", msg);
    await update(orderId, { status: "error", errorText: msg });
    const failedOrder = await prisma.order.findUnique({ where: { id: orderId } });
    if (failedOrder) await notifyOrderDone(failedOrder);
    throw e;
  }
}
