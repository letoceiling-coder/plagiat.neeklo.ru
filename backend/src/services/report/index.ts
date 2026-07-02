import { chromium } from "playwright";
import { renderReportHtml } from "./template";
import type { ReportData, ReportFragment, HeatSection, DocumentInfo, ReportSource } from "./types";
import type { ApResult, AiDetectionSummary } from "../antiplagiat/types";
import type { BlockRewrite } from "../rewrite";
import type { DocBlock } from "../extract";
import { detectAiContent } from "../antiplagiat/ai-detection";

/** Полный список модулей поиска (как в отчёте Антиплагиат ВУЗ). */
const SEARCH_MODULES = [
  "Интернет Плюс",
  "Сводная коллекция ЭБС",
  "Публикации eLIBRARY",
  "Цитирование",
  "Шаблонные фразы",
  "СПС ГАРАНТ: нормативно-правовая документация",
  "СПС ГАРАНТ: аналитика",
  "Учебные работы",
  "СМИ России и СНГ",
  "Перефразированные заимствования по коллекции Интернет в русском сегменте",
  "Переводные заимствования по коллекции Интернет в русском сегменте",
  "Патенты СССР, РФ, СНГ",
  "Модуль определения ИИ (нейросетевой генерации)",
];

function toAiSummary(r: ApResult, text: string): AiDetectionSummary {
  if (r.ai) return r.ai;
  const d = detectAiContent(text);
  return {
    aiScore: d.aiScore,
    verdict: d.verdict,
    confidence: d.confidence,
    signals: d.signals,
    suspiciousSentences: d.suspiciousSentences,
  };
}

export * from "./types";
export { renderReportHtml };

function norm(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/* Сопоставляет проблемный фрагмент с переработанным блоком. */
function findRewrite(
  fragmentText: string,
  details: BlockRewrite[]
): BlockRewrite | undefined {
  const key = norm(fragmentText).slice(0, 50);
  if (!key) return undefined;
  return details.find((d) => norm(d.before).includes(key));
}

export interface BuildReportParams {
  fileName: string;
  author?: string | null;
  pages: number;
  mode: string;
  targetUniqueness: number;
  providerAntiplagiat: string;
  providerAi: string;
  before: ApResult;
  after: ApResult;
  rewriteDetails: BlockRewrite[];
  originalBlocks: DocBlock[];
}

export function buildReportData(p: BuildReportParams): ReportData {
  // Пофрагментный разбор: фрагменты проверки «до» + что сделал рерайт.
  const fragments: ReportFragment[] = p.before.fragments.map((f) => {
    const rw = findRewrite(f.text, p.rewriteDetails);
    const resolved = Boolean(rw && rw.changed);
    return {
      text: f.text,
      type: f.type,
      reason: f.reason,
      sourceName: f.sourceName,
      percent: f.percent,
      section: f.section,
      resolved,
      afterText: resolved ? rw!.after.slice(0, 500) : undefined,
      technique: rw?.technique,
    };
  });

  // Тепловая карта: группировка совпадений по разделам (заголовкам).
  const heatmap = buildHeatmap(p.originalBlocks, p.before);

  // Итоги рерайта.
  const techniques: Record<string, number> = {};
  let changed = 0;
  for (const d of p.rewriteDetails) {
    if (d.changed) {
      changed++;
      techniques[d.technique] = (techniques[d.technique] || 0) + 1;
    }
  }

  const fullText = p.originalBlocks.map((b) => b.text).join("\n");
  const afterText = p.rewriteDetails.map((d) => (d.changed ? d.after : d.before)).join("\n");
  const words = fullText.split(/\s+/).filter(Boolean);
  const sentenceTexts = fullText.split(/[.!?…]+/).map((s) => s.trim()).filter((s) => s.length > 8);
  const sentenceWords = sentenceTexts.map((s) => s.split(/\s+/).filter(Boolean).length).filter(Boolean);
  const avgSentenceWords = sentenceWords.length
    ? round2(sentenceWords.reduce((a, b) => a + b, 0) / sentenceWords.length)
    : 0;
  const normalizedWords = fullText.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const lexicalDiversity = normalizedWords.length
    ? round2((new Set(normalizedWords).size / normalizedWords.length) * 100)
    : 0;
  const personalPronouns = /\b(я|мы|мне|нам|меня|нас|мой|моя|мое|мои|наш|наша|наше|наши)\b/iu.test(fullText);

  const aiBefore = toAiSummary(p.before, fullText);
  const aiAfter = toAiSummary(p.after, afterText || fullText);

  const documentInfo: DocumentInfo = {
    charCount: fullText.length,
    wordCount: words.length,
    sentenceCount: sentenceTexts.length,
    paragraphCount: p.originalBlocks.filter((b) => b.type !== "heading" && b.text.trim().length > 20).length,
    avgSentenceWords,
    lexicalDiversity,
    personalPronouns,
    checkedPercent: 100,
    documentNumber: makeDocumentNumber(fullText),
  };

  const score = (r: ApResult, ai: AiDetectionSummary) => ({
    originality: r.originality,
    matches: r.matches,
    citations: r.citations,
    selfCitations: r.selfCitations ?? 0,
    aiScore: ai.aiScore,
  });

  const sourcesDetailed = buildDetailedSources(p.before);

  return {
    fileName: p.fileName,
    author: p.author,
    pages: p.pages,
    mode: p.mode,
    createdAt: new Date().toLocaleString("ru-RU"),
    targetUniqueness: p.targetUniqueness,
    documentInfo,
    before: { ...score(p.before, aiBefore), sources: p.before.sources },
    after: { ...score(p.after, aiAfter), sources: p.after.sources },
    delta: {
      originality: round2(p.after.originality - p.before.originality),
      matches: round2(p.after.matches - p.before.matches),
      citations: round2(p.after.citations - p.before.citations),
      selfCitations: round2((p.after.selfCitations ?? 0) - (p.before.selfCitations ?? 0)),
      aiScore: round2(aiAfter.aiScore - aiBefore.aiScore),
    },
    fragments,
    heatmap,
    rewriteSummary: {
      totalBlocks: p.rewriteDetails.length,
      changedBlocks: changed,
      techniques,
    },
    providerAntiplagiat: p.providerAntiplagiat,
    providerAi: p.providerAi,
    searchModules: SEARCH_MODULES,
    sourcesDetailed,
    aiBefore,
    aiAfter,
  };
}

/** Технический номер документа из хеша текста (как в отчёте Антиплагиат). */
function makeDocumentNumber(text: string): string {
  let h = 0;
  for (let i = 0; i < text.length; i++) {
    h = (h * 31 + text.charCodeAt(i)) >>> 0;
  }
  return String(100000 + (h % 900000));
}

/** Источники «до» с разбивкой долей и привязкой к модулю поиска. */
function buildDetailedSources(before: ApResult): ReportSource[] {
  const totalMatch = before.sources.reduce((a, s) => a + s.percent, 0) || 1;
  const moduleFor = (s: { url?: string; name: string }): string => {
    const blob = `${s.url ?? ""} ${s.name}`.toLowerCase();
    if (/studfile|studopedia|allbest|referat|coursework|учебн|вкр|диплом|курсов/.test(blob))
      return "Учебные работы";
    if (/elibrary|cyberleninka|научн|вестник/.test(blob)) return "Публикации eLIBRARY";
    if (/garant|гарант|консультант|кодекс|закон|фз|постановлен/.test(blob))
      return "СПС ГАРАНТ: аналитика";
    if (/шаблон|template/.test(blob)) return "Шаблонные фразы";
    if (/http|www|\.ru|\.com|\.org/.test(blob)) return "Интернет Плюс";
    return "Сводная коллекция ЭБС";
  };
  return before.sources.map((s, i) => ({
    num: i + 1,
    name: s.name,
    url: s.url,
    shareInText: round2(s.percent),
    shareInReport: round2((s.percent / totalMatch) * 100),
    module: moduleFor(s),
    actualOn: undefined,
    note: undefined,
  }));
}

function buildHeatmap(blocks: DocBlock[], before: ApResult): HeatSection[] {
  // Делим документ на разделы по заголовкам.
  const sections: { title: string; text: string }[] = [];
  let current = { title: "Введение / начало документа", text: "" };
  for (const b of blocks) {
    if (b.type === "heading") {
      if (current.text.trim()) sections.push(current);
      current = { title: b.text.slice(0, 80), text: "" };
    } else {
      current.text += " " + b.text;
    }
  }
  if (current.text.trim()) sections.push(current);

  if (sections.length === 0) return [];

  // Плотность совпадений = сколько проблемных фрагментов попало в раздел.
  return sections
    .map((s) => {
      const key = norm(s.text);
      const hit = before.fragments.filter(
        (f) => f.type !== "ai" && key.includes(norm(f.text).slice(0, 40))
      );
      const percent = hit.reduce((acc, f) => acc + f.percent, 0);
      return { title: s.title, matchPercent: round2(percent) };
    })
    .filter((s) => s.title)
    .slice(0, 20);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/* Рендерит подробный отчёт в PDF через headless Chromium. */
export async function renderReportPdf(data: ReportData): Promise<Buffer> {
  const html = renderReportHtml(data);
  const browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle" });
    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "12mm", bottom: "12mm", left: "10mm", right: "10mm" },
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close().catch(() => {});
  }
}
