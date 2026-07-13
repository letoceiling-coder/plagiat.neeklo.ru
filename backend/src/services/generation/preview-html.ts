import prisma from "../../lib/prisma";
import { chartHtml, tableHtml, isChartData, isTableData } from "./charts";
import type { VkrOutline } from "./types";

const CSS = `
body{font-family:'Times New Roman',serif;font-size:14pt;line-height:1.5;margin:2cm 1cm 2cm 3cm;color:#111}
h1{font-size:16pt;text-align:center;font-weight:bold;margin:2em 0 1em;page-break-before:always}
h2{font-size:14pt;text-align:center;font-weight:bold;margin:1.5em 0 1em}
h3{font-size:14pt;text-align:center;font-weight:bold;margin:1em 0}
p{text-align:justify;text-indent:1.5em;margin:0 0 0.5em}
.toc{margin:2em 0}
.table-caption{text-align:left;text-indent:0;font-size:14pt;margin:0.5em 0 0.25em}
.figure-caption{text-align:center;text-indent:0;font-size:14pt;margin:0.5em 0}
.source-note{text-align:left;text-indent:0;font-style:italic;font-size:12pt;margin:0.25em 0 0.75em}
table{border-collapse:collapse;width:100%;margin:0 0 0.25em;font-size:12pt;table-layout:fixed}
th,td{border:1px solid #333;padding:4px 6px;vertical-align:middle;word-break:normal;overflow-wrap:break-word}
th{text-align:center;font-weight:bold}
td{text-align:center}
td:first-child{text-align:left}
.chart{margin:1em auto;display:block;max-width:100%}
.title-page{text-align:center;margin-top:30vh}
`;
const RU_TABLE = "\u0422\u0430\u0431\u043b\u0438\u0446\u0430";
const RU_FIGURE = "\u0420\u0438\u0441\u0443\u043d\u043e\u043a";
const RU_SOURCE = "\u0418\u0441\u0442\u043e\u0447\u043d\u0438\u043a";

export async function buildPreviewHtml(projectId: string): Promise<string> {
  const project = await prisma.generationProject.findUnique({ where: { id: projectId } });
  if (!project) throw new Error("Project not found");

  const sections = await prisma.generationSection.findMany({
    where: { projectId },
    orderBy: { sortOrder: "asc" },
  });
  const figures = await prisma.generationFigure.findMany({
    where: { projectId },
    orderBy: { sortOrder: "asc" },
  });
  const outline = project.outlineJson as unknown as VkrOutline | null;

  let tableNum = 0;
  let chartNum = 0;
  let currentChapter = 0;
  const parts: string[] = [];

  parts.push(`<div class="title-page"><h1 style="page-break-before:auto">ВЫПУСКНАЯ КВАЛИФИКАЦИОННАЯ РАБОТА</h1><p style="text-indent:0;text-align:center">${esc(project.topic)}</p></div>`);

  if (outline) {
    parts.push(`<h1 style="page-break-before:always">СОДЕРЖАНИЕ</h1><div class="toc">`);
    for (const ch of outline.chapters) {
      parts.push(`<p style="text-indent:0">${esc(ch.title)}</p>`);
      for (const s of ch.sections) parts.push(`<p style="text-indent:2em">${esc(s.number + " " + s.title)}</p>`);
    }
    parts.push(`</div>`);
  }

  for (const sec of sections) {
    if (!sec.content?.trim()) continue;

    if (sec.kind === "introduction") parts.push(`<h1>ВВЕДЕНИЕ</h1>`);
    else if (sec.kind === "conclusion") parts.push(`<h1>ЗАКЛЮЧЕНИЕ</h1>`);
    else if (sec.kind === "bibliography") parts.push(`<h1>СПИСОК ИСПОЛЬЗОВАННЫХ ИСТОЧНИКОВ</h1>`);
    else if (sec.kind === "section" && sec.chapterNum && sec.chapterNum !== currentChapter) {
      currentChapter = sec.chapterNum;
      const ch = outline?.chapters.find((c) => c.number === currentChapter);
      if (ch) parts.push(`<h1>${esc(ch.title)}</h1>`);
    }

    if (sec.kind === "section" || sec.kind === "chapter_summary") {
      parts.push(`<h2>${esc(sec.title)}</h2>`);
    }

    for (const part of sec.content.split(/\n\n+/).filter(Boolean)) {
      parts.push(`<p>${esc(part)}</p>`);
    }

    for (const fig of figures.filter((f) => f.sectionId === sec.id)) {
      const data = fig.dataJson;
      if (fig.kind === "table" && isTableData(data)) {
        tableNum++;
        parts.push(`<p class="table-caption">${RU_TABLE} ${tableNum} - ${esc(contextualCaption(fig.caption, "table", sec.title))}</p>`);
        parts.push(tableHtml(data));
        parts.push(`<p class="source-note">${esc(normalizeSourceNote((data as { sourceNote?: string }).sourceNote))}</p>`);
      } else if (fig.kind === "chart" && isChartData(data)) {
        chartNum++;
        parts.push(`<div class="chart">${chartHtml(data)}</div>`);
        parts.push(`<p class="figure-caption">${RU_FIGURE} ${chartNum} - ${esc(contextualCaption(fig.caption, "chart", sec.title))}</p>`);
      }
    }
  }

  return `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><title>${esc(project.topic)}</title><style>${CSS}</style></head><body>${parts.join("\n")}</body></html>`;
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function sanitizeCaption(caption: string, kind: "table" | "chart"): string {
  const prefix = kind === "table" ? /^(?:таблица|С‚Р°Р±Р»РёС†Р°|table)\s*\d*\s*[-–—.:]?\s*/i : /^(?:рисунок|рис\.?|СЂРёСЃСѓРЅРѕРє|СЂРёСЃ\.?|figure)\s*\d*\s*[-–—.:]?\s*/i;
  const clean = caption
    .replace(prefix, "")
    .replace(/\s*(?:Источник|РСЃС‚РѕС‡РЅРёРє):\s*.*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  return clean || (kind === "table" ? "Результаты анализа" : "Результаты визуализации");
}

function contextualCaption(caption: string, kind: "table" | "chart", sectionTitle: string): string {
  const clean = sanitizeCaption(caption, kind);
  const generic =
    kind === "table"
      ? /^(?:Сравнение подходов(?: к разработке)?\.?|Матрица требований к системе\.?|Результаты анализа)$/i.test(clean)
      : /^(?:Оценка факторов|Результаты визуализации)$/i.test(clean);
  if (!generic) return clean;
  const base = sectionTitle.replace(/^\d+(?:\.\d+)*\s+/, "").replace(/\s+/g, " ").trim();
  return kind === "table"
    ? `Аналитическая таблица по разделу «${base || "исследования"}»`
    : `Визуализация по разделу «${base || "исследования"}»`;
}

function normalizeSourceNote(note?: string | null): string {
  const clean = (note ?? "").replace(/^(?:Источник|РСЃС‚РѕС‡РЅРёРє):\s*/i, "").replace(/\s+/g, " ").trim();
  return `${RU_SOURCE}: ${clean || "составлено автором на основе проведенного исследования."}`;
}
