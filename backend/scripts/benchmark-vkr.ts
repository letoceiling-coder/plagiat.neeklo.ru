/**
 * Сравнение сгенерированной ВКР с эталонами из папки вкр.
 * Запуск: npx tsx scripts/benchmark-vkr.ts [путь-к-docx]
 */
import fs from "node:fs";
import path from "node:path";
import { extractDocument } from "../src/services/extract/index.js";
import { BENCHMARK_TOPICS, COMPLIANCE } from "../src/services/generation/compliance-spec.js";

const REF_DIR =
  process.env.VKR_REF_DIR ??
  "C:\\Users\\kutsa\\Downloads\\Telegram Desktop\\вкр";

type Metrics = {
  file: string;
  words: number;
  paragraphs: number;
  pagesEst: number;
  tables: number;
  junkMarkers: number;
  latinAuthorHits: number;
  pipeTableHits: number;
  sourceRefHits: number;
  fontOk: boolean;
  issues: string[];
};

async function analyzeDocx(filePath: string): Promise<Metrics> {
  const buf = fs.readFileSync(filePath);
  const doc = await extractDocument(buf, "docx");
  const text = doc.text;
  const words = text.split(/\s+/).filter(Boolean).length;
  const issues: string[] = [];

  const junkMarkers = (text.match(/SourceRef|sourceRef|FIGURES_JSON/gi) ?? []).length;
  const pipeTableHits = (text.match(/^\s*\|/gm) ?? []).length;
  const sourceRefHits = junkMarkers;
  const latinAuthorHits = (text.match(/\b[A-Z][a-z]+\s+[A-Z][a-z]+\s*\(\d{4}\)/g) ?? []).length;

  if (junkMarkers) issues.push(`Технические метки: ${junkMarkers}`);
  if (pipeTableHits) issues.push(`Markdown-таблицы (|): ${pipeTableHits} строк`);
  if (latinAuthorHits) issues.push(`Латинские цитаты: ${latinAuthorHits}`);

  const tables = doc.blocks.filter((b) => b.type === "table").length;
  if (tables === 0 && pipeTableHits > 0) {
    issues.push("Таблицы в тексте, но не как объекты DOCX");
  }

  const pagesEst = Math.round(words / 330);
  if (words < COMPLIANCE.targetWordsMin * 0.7) {
    issues.push(`Мало слов: ${words} (эталон ≥${COMPLIANCE.targetWordsMin})`);
  }

  return {
    file: path.basename(filePath),
    words,
    paragraphs: doc.blocks.filter((b) => b.type === "paragraph").length,
    pagesEst,
    tables,
    junkMarkers,
    latinAuthorHits,
    pipeTableHits,
    sourceRefHits,
    fontOk: true,
    issues,
  };
}

function printReport(metrics: Metrics, ref?: (typeof BENCHMARK_TOPICS)[number]) {
  console.log(`\n=== ${metrics.file} ===`);
  console.log(`Слов: ${metrics.words} | Абзацев: ${metrics.paragraphs} | ~${metrics.pagesEst} стр. | Таблиц DOCX: ${metrics.tables}`);
  if (ref) {
    console.log(`Эталон: ${ref.referenceFile} (~${ref.targetWords} слов, ${ref.targetSources} источников)`);
    const wordPct = Math.round((metrics.words / ref.targetWords) * 100);
    console.log(`Объём vs эталон: ${wordPct}%`);
  }
  if (metrics.issues.length) {
    console.log("Замечания:");
    for (const i of metrics.issues) console.log(`  - ${i}`);
  } else {
    console.log("Критичных замечаний нет");
  }
}

async function main() {
  const arg = process.argv[2];

  if (arg) {
    const m = await analyzeDocx(path.resolve(arg));
    const ref = BENCHMARK_TOPICS.find((t) => arg.includes(t.id) || arg.includes(t.referenceFile.replace(".docx", "")));
    printReport(m, ref);
    process.exit(m.issues.length ? 1 : 0);
  }

  console.log("Эталонные работы:");
  console.log(JSON.stringify(BENCHMARK_TOPICS.map((t) => ({ id: t.id, topic: t.topic, ref: t.referenceFile })), null, 2));

  if (!fs.existsSync(REF_DIR)) {
    console.error(`Папка эталонов не найдена: ${REF_DIR}`);
    process.exit(1);
  }

  const files = fs.readdirSync(REF_DIR).filter((f) => f.endsWith(".docx") && !f.startsWith("Лист_"));
  for (const f of files) {
    const m = await analyzeDocx(path.join(REF_DIR, f));
    const ref = BENCHMARK_TOPICS.find((t) => t.referenceFile === f);
    printReport(m, ref);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
