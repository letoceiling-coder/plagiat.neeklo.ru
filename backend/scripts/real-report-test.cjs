/* Реальный end-to-end тест отчёта на конкретном .docx:
 * извлечение → AI-детекция → проверка оригинальности (mock) →
 * рерайт (uniqueness) → проверка «после» → сборка ReportData → рендер PDF.
 * Запуск: docker exec plagiat-backend-1 node /tmp/real-report-test.cjs /tmp/in.docx /tmp/out.pdf
 */
const fs = require("fs");

const { extractDocument, blocksToText } = require("/app/dist/services/extract/index.js");
const { detectAiContent } = require("/app/dist/services/antiplagiat/ai-detection.js");
const { ownEngineAntiplagiat } = require("/app/dist/services/antiplagiat/own-engine.js");
const { rewriteDocument } = require("/app/dist/services/rewrite/index.js");
const { buildReportData, renderReportPdf } = require("/app/dist/services/report/index.js");

(async () => {
  const inPath = process.argv[2] || "/tmp/in.docx";
  const outPath = process.argv[3] || "/tmp/out.pdf";
  const buffer = fs.readFileSync(inPath);

  console.log("=== ИЗВЛЕЧЕНИЕ ===");
  const doc = await extractDocument(buffer, "docx");
  console.log("Блоков:", doc.blocks.length, "| Страниц:", doc.pages, "| Автор:", doc.author || "—");
  console.log("Символов:", doc.text.length, "| Слов:", doc.text.split(/\s+/).filter(Boolean).length);

  console.log("\n=== AI-ДЕТЕКЦИЯ (исходный текст) ===");
  const ai = detectAiContent(doc.text);
  console.log("aiScore:", ai.aiScore + "%", "| вердикт:", ai.verdict, "| достоверность:", ai.confidence + "%");
  console.log("Сигналы:");
  for (const s of ai.signals) {
    console.log(`  • ${s.label}: ${s.value} ${s.unit}  → вклад ${(s.score * 100).toFixed(0)}%`);
  }
  console.log("Подозрительных предложений:", ai.suspiciousSentences.length);
  ai.suspiciousSentences.slice(0, 5).forEach((s, i) =>
    console.log(`  [${i + 1}] ${s.score}% (${s.reason}) — ${s.text.slice(0, 90)}…`)
  );

  console.log("\n=== ПРОВЕРКА ОРИГИНАЛЬНОСТИ (��� ������, до) ===");
  const before = await ownEngineAntiplagiat.check({
    text: doc.text,
    blocks: doc.blocks,
    fileBuffer: buffer,
    fileName: "test.docx",
    phase: "before",
  });
  console.log(
    `Оригинальность ${before.originality}% | Совпадения ${before.matches}% | Цитирования ${before.citations}% | ИИ ${before.ai?.aiScore}%`
  );
  console.log("Источников:", before.sources.length, "| Фрагментов:", before.fragments.length);

  console.log("\n=== РЕРАЙТ (uniqueness) ===");
  let rewrite;
  try {
    rewrite = await rewriteDocument(doc.blocks, "uniqueness");
    const changed = rewrite.details.filter((d) => d.changed).length;
    console.log("Переработано блоков:", changed, "из", rewrite.details.length);
  } catch (e) {
    console.log("Рерайт пропущен (провайдер недоступен):", e.message);
    rewrite = { blocks: doc.blocks, details: doc.blocks.map((b) => ({ before: b.text, after: b.text, changed: false, technique: "mixed" })) };
  }

  console.log("\n=== ПРОВЕРКА (после) ===");
  const after = await ownEngineAntiplagiat.check({
    text: blocksToText(rewrite.blocks),
    blocks: rewrite.blocks,
    fileBuffer: buffer,
    fileName: "test.docx",
    phase: "after",
    previous: before,
  });
  console.log(
    `Оригинальность ${after.originality}% | ИИ ${after.ai?.aiScore}% (было ${before.ai?.aiScore}%)`
  );

  console.log("\n=== СБОРКА ОТЧЁТА + РЕНДЕР PDF ===");
  const data = buildReportData({
    fileName: "Разработка веб-приложения для учета заявок технической поддержки.docx",
    author: doc.author,
    pages: doc.pages,
    mode: "full",
    targetUniqueness: 82,
    providerAntiplagiat: "Демо-режим (mock)",
    providerAi: "Эвристический модуль",
    before,
    after,
    rewriteDetails: rewrite.details,
    originalBlocks: doc.blocks,
  });
  console.log("№ документа:", data.documentInfo.documentNumber);
  console.log("Модулей поиска:", data.searchModules.length);
  console.log("Источников (detailed):", data.sourcesDetailed.length);
  console.log("Разделов в тепловой карте:", data.heatmap.length);
  console.log("AI before:", data.aiBefore.aiScore + "%", "| AI after:", data.aiAfter.aiScore + "%");

  const pdf = await renderReportPdf(data);
  fs.writeFileSync(outPath, pdf);
  console.log("PDF сохранён:", outPath, "| Размер:", (pdf.length / 1024).toFixed(1), "КБ");
  console.log("\n=== ТЕСТ ПРОЙДЕН ===");
})().catch((e) => {
  console.error("ТЕСТ УПАЛ:", e);
  process.exit(1);
});
