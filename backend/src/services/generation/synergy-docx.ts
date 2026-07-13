import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
  ImageRun,
  PageBreak,
  PageNumber,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
  convertMillimetersToTwip,
} from "docx";
import prisma from "../../lib/prisma";
import { sanitizeDocxText } from "../docxgen";
import { stripMarkdown } from "./text-cleanup";
import { normalizeTableData } from "./table-normalize";
import { chartToPng, isChartData, isTableData } from "./charts";
import type { VkrOutline, TableFigureData } from "./types";
import { COMPLIANCE } from "./compliance-spec";
import { isJunkParagraph } from "./citations";

const MARGIN = {
  top: convertMillimetersToTwip(COMPLIANCE.marginMm.top),
  bottom: convertMillimetersToTwip(COMPLIANCE.marginMm.bottom),
  left: convertMillimetersToTwip(COMPLIANCE.marginMm.left),
  right: convertMillimetersToTwip(COMPLIANCE.marginMm.right),
};
const RU_TABLE = "\u0422\u0430\u0431\u043b\u0438\u0446\u0430";
const RU_FIGURE = "\u0420\u0438\u0441\u0443\u043d\u043e\u043a";
const RU_SOURCE = "\u0418\u0441\u0442\u043e\u0447\u043d\u0438\u043a";

function bodyPara(text: string, opts?: { indent?: boolean; bold?: boolean }): Paragraph {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: COMPLIANCE.lineSpacing, after: 120 },
    indent:
      opts?.indent === false
        ? undefined
        : { firstLine: convertMillimetersToTwip(COMPLIANCE.firstLineIndentMm) },
    children: [
      new TextRun({
        text: sanitizeDocxText(text),
        font: COMPLIANCE.font,
        size: COMPLIANCE.bodySizeHalfPoints,
        bold: opts?.bold,
      }),
    ],
  });
}

function centerPara(text: string, bold = false, size = 28): Paragraph {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 160, line: 240 },
    children: [new TextRun({ text: sanitizeDocxText(text), font: "Times New Roman", size, bold })],
  });
}

function chapterTitle(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    alignment: AlignmentType.CENTER,
    spacing: { before: 400, after: 200, line: 240 },
    pageBreakBefore: true,
    children: [
      new TextRun({
        text: sanitizeDocxText(text),
        font: COMPLIANCE.font,
        size: COMPLIANCE.chapterSizeHalfPoints,
        bold: true,
      }),
    ],
  });
}

function sectionTitle(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    alignment: AlignmentType.CENTER,
    spacing: { before: 240, after: 160, line: 240 },
    children: [new TextRun({ text: sanitizeDocxText(text), font: "Times New Roman", size: 28, bold: true })],
  });
}

function figureCaption(text: string): Paragraph {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 120, after: 120, line: 240 },
    keepLines: true,
    children: [new TextRun({ text: sanitizeDocxText(text), font: COMPLIANCE.font, size: COMPLIANCE.captionSizeHalfPoints })],
  });
}

function tableCaption(n: number, caption: string): Paragraph {
  const clean = sanitizeCaption(caption, "table");
  return new Paragraph({
    alignment: AlignmentType.LEFT,
    spacing: { before: 120, after: 60, line: 240 },
    keepNext: true,
    keepLines: true,
    children: [
      new TextRun({
        text: sanitizeDocxText(`${RU_TABLE} ${n} - ${clean}`),
        font: COMPLIANCE.font,
        size: COMPLIANCE.captionSizeHalfPoints,
      }),
    ],
  });
}

function chartCaption(n: number, caption: string): Paragraph {
  const clean = sanitizeCaption(caption, "chart");
  return figureCaption(`${RU_FIGURE} ${n} - ${clean}`);
}

function sourceNote(text?: string | null): Paragraph {
  return new Paragraph({
    alignment: AlignmentType.LEFT,
    spacing: { before: 60, after: 120, line: 240 },
    children: [
      new TextRun({
        text: sanitizeDocxText(normalizeSourceNote(text)),
        font: COMPLIANCE.font,
        size: 24,
        italics: true,
      }),
    ],
  });
}

function tocLine(title: string, pageHint: string): Paragraph {
  return new Paragraph({
    tabStops: [{ type: "right", position: convertMillimetersToTwip(165) }],
    spacing: { line: 360, after: 0 },
    children: [
      new TextRun({ text: sanitizeDocxText(title), font: COMPLIANCE.font, size: COMPLIANCE.bodySizeHalfPoints }),
      new TextRun({ text: "\t", font: COMPLIANCE.font, size: COMPLIANCE.bodySizeHalfPoints }),
      new TextRun({ text: sanitizeDocxText(pageHint), font: COMPLIANCE.font, size: COMPLIANCE.bodySizeHalfPoints }),
    ],
  });
}

function buildTable(headers: string[], rows: string[][]): Table {
  const data = normalizeTableData({ headers, rows });
  const colCount = data.headers.length;
  const pageWidth = convertMillimetersToTwip(170);
  const colWidth = Math.floor(pageWidth / colCount);
  const borders = {
    top: { style: BorderStyle.SINGLE, size: 6, color: "000000" },
    bottom: { style: BorderStyle.SINGLE, size: 6, color: "000000" },
    left: { style: BorderStyle.SINGLE, size: 6, color: "000000" },
    right: { style: BorderStyle.SINGLE, size: 6, color: "000000" },
    insideHorizontal: { style: BorderStyle.SINGLE, size: 6, color: "000000" },
    insideVertical: { style: BorderStyle.SINGLE, size: 6, color: "000000" },
  };

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    columnWidths: Array(colCount).fill(colWidth),
    layout: TableLayoutType.FIXED,
    alignment: AlignmentType.CENTER,
    borders,
    margins: {
      top: 80,
      bottom: 80,
      left: 80,
      right: 80,
    },
    rows: [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: data.headers.map(
          (h) =>
            new TableCell({
              width: { size: colWidth, type: WidthType.DXA },
              verticalAlign: VerticalAlign.CENTER,
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { line: 240, before: 0, after: 0 },
                  children: [
                    new TextRun({
                      text: sanitizeDocxText(stripMarkdown(h)),
                      font: COMPLIANCE.font,
                      size: COMPLIANCE.tableSizeHalfPoints,
                      bold: true,
                    }),
                  ],
                }),
              ],
            })
        ),
      }),
      ...data.rows.map(
        (r) =>
          new TableRow({
            cantSplit: true,
            children: r.map(
              (cell, index) =>
                new TableCell({
                  width: { size: colWidth, type: WidthType.DXA },
                  verticalAlign: VerticalAlign.CENTER,
                  children: [
                    new Paragraph({
                      alignment: index === 0 ? AlignmentType.LEFT : AlignmentType.CENTER,
                      spacing: { line: 240, before: 0, after: 0 },
                      children: [
                        new TextRun({
                          text: sanitizeDocxText(stripMarkdown(cell)),
                          font: COMPLIANCE.font,
                          size: COMPLIANCE.tableSizeHalfPoints,
                        }),
                      ],
                    }),
                  ],
                })
            ),
          })
      ),
    ],
  });
}

function sanitizeCaption(caption: string, kind: "table" | "chart"): string {
  const prefix = kind === "table" ? /^(?:таблица|С‚Р°Р±Р»РёС†Р°|table)\s*\d*\s*[-–—.:]?\s*/i : /^(?:рисунок|рис\.?|СЂРёСЃСѓРЅРѕРє|СЂРёСЃ\.?|figure)\s*\d*\s*[-–—.:]?\s*/i;
  const clean = stripMarkdown(caption)
    .replace(prefix, "")
    .replace(/\s*(?:Источник|РСЃС‚РѕС‡РЅРёРє):\s*.*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  return clean || (kind === "table" ? "\u0420\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442\u044b \u0430\u043d\u0430\u043b\u0438\u0437\u0430" : "\u0420\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442\u044b \u0432\u0438\u0437\u0443\u0430\u043b\u0438\u0437\u0430\u0446\u0438\u0438");
}

function contextualCaption(caption: string, kind: "table" | "chart", sectionTitle: string): string {
  const clean = sanitizeCaption(caption, kind);
  const generic =
    kind === "table"
      ? /^(?:\u0421\u0440\u0430\u0432\u043d\u0435\u043d\u0438\u0435 \u043f\u043e\u0434\u0445\u043e\u0434\u043e\u0432(?: \u043a \u0440\u0430\u0437\u0440\u0430\u0431\u043e\u0442\u043a\u0435)?\.?|\u041c\u0430\u0442\u0440\u0438\u0446\u0430 \u0442\u0440\u0435\u0431\u043e\u0432\u0430\u043d\u0438\u0439 \u043a \u0441\u0438\u0441\u0442\u0435\u043c\u0435\.?|\u0420\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442\u044b \u0430\u043d\u0430\u043b\u0438\u0437\u0430)$/i.test(clean)
      : /^(?:\u041e\u0446\u0435\u043d\u043a\u0430 \u0444\u0430\u043a\u0442\u043e\u0440\u043e\u0432|\u0420\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442\u044b \u0432\u0438\u0437\u0443\u0430\u043b\u0438\u0437\u0430\u0446\u0438\u0438)$/i.test(clean);
  if (!generic) return clean;
  const base = stripMarkdown(sectionTitle)
    .replace(/^\d+(?:\.\d+)*\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
  return kind === "table"
    ? `\u0410\u043d\u0430\u043b\u0438\u0442\u0438\u0447\u0435\u0441\u043a\u0430\u044f \u0442\u0430\u0431\u043b\u0438\u0446\u0430 \u043f\u043e \u0440\u0430\u0437\u0434\u0435\u043b\u0443 «${base || "\u0438\u0441\u0441\u043b\u0435\u0434\u043e\u0432\u0430\u043d\u0438\u044f"}»`
    : `\u0412\u0438\u0437\u0443\u0430\u043b\u0438\u0437\u0430\u0446\u0438\u044f \u043f\u043e \u0440\u0430\u0437\u0434\u0435\u043b\u0443 «${base || "\u0438\u0441\u0441\u043b\u0435\u0434\u043e\u0432\u0430\u043d\u0438\u044f"}»`;
}

function normalizeSourceNote(note?: string | null): string {
  const clean = (note ?? "")
    .replace(/^(?:Источник|РСЃС‚РѕС‡РЅРёРє):\s*/i, "")
    .replace(/\s+/g, " ")
    .trim();
  return `${RU_SOURCE}: ${clean || "\u0441\u043e\u0441\u0442\u0430\u0432\u043b\u0435\u043d\u043e \u0430\u0432\u0442\u043e\u0440\u043e\u043c \u043d\u0430 \u043e\u0441\u043d\u043e\u0432\u0435 \u043f\u0440\u043e\u0432\u0435\u0434\u0435\u043d\u043d\u043e\u0433\u043e \u0438\u0441\u0441\u043b\u0435\u0434\u043e\u0432\u0430\u043d\u0438\u044f."}`;
}

function titlePage(topic: string): Paragraph[] {
  return [
    centerPara("МИНИСТЕРСТВО НАУКИ И ВЫСШЕГО ОБРАЗОВАНИЯ РОССИЙСКОЙ ФЕДЕРАЦИИ", true),
    centerPara("ФГБОУ ВО «УНИВЕРСИТЕТ «СИНЕРГИЯ»", true),
    centerPara("Институт экономики и управления", false),
    centerPara("Кафедра менеджмента", false),
    new Paragraph({ spacing: { before: 600 } }),
    centerPara("ВЫПУСКНАЯ КВАЛИФИКАЦИОННАЯ РАБОТА", true, 32),
    centerPara(topic, false, 28),
    new Paragraph({ spacing: { before: 800 } }),
    bodyPara("Выполнил(а) студент(ка) группы ________", { indent: false }),
    bodyPara("________________________ / ________________________", { indent: false }),
    bodyPara("", { indent: false }),
    bodyPara("Научный руководитель:", { indent: false }),
    bodyPara("________________________ / ________________________", { indent: false }),
    new Paragraph({ spacing: { before: 600 } }),
    centerPara("Москва 2026"),
    new Paragraph({ children: [new PageBreak()] }),
  ];
}

function assignmentPage(topic: string): Paragraph[] {
  return [
    centerPara("ЗАДАНИЕ", true, 32),
    centerPara("на выполнение выпускной квалификационной работы", true),
    new Paragraph({ spacing: { before: 240 } }),
    bodyPara(`Тема работы: «${topic}»`),
    bodyPara(
      "Содержание работы: введение; теоретико-методологические основы; анализ объекта исследования; практические рекомендации; заключение; список использованных источников; приложения."
    ),
    bodyPara("Исходные данные: научная и учебная литература, нормативные акты, статистические материалы 2023-2026 гг."),
    bodyPara("Срок представления работы: «___» __________ 2026 г."),
    new Paragraph({ spacing: { before: 400 } }),
    bodyPara("Научный руководитель ________________________", { indent: false }),
    bodyPara("Задание принял(а) к исполнению ________________________", { indent: false }),
    new Paragraph({ children: [new PageBreak()] }),
  ];
}

function buildToc(outline: VkrOutline): Paragraph[] {
  const items: Paragraph[] = [centerPara("СОДЕРЖАНИЕ", true), new Paragraph({ spacing: { after: 200 } })];
  let page = 3;
  items.push(tocLine(outline.introduction.title, String(page++)));
  for (const ch of outline.chapters) {
    items.push(tocLine(ch.title, String(page)));
    page += 2;
    for (const s of ch.sections) {
      items.push(tocLine(`  ${s.number} ${s.title}`, String(page++)));
    }
    items.push(tocLine(ch.summaryTitle, String(page++)));
  }
  items.push(tocLine(outline.conclusion.title, String(page++)));
  items.push(tocLine(outline.bibliography.title, String(page++)));
  for (const app of outline.appendices ?? []) {
    items.push(tocLine(app.title, String(page++)));
  }
  items.push(new Paragraph({ children: [new PageBreak()] }));
  return items;
}

export async function buildSynergyDocx(projectId: string): Promise<Buffer> {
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

  const children: (Paragraph | Table)[] = [
    ...titlePage(project.topic),
    ...assignmentPage(project.topic),
  ];

  if (outline) {
    children.push(...buildToc(outline));
  }

  let tableNum = 0;
  let chartNum = 0;
  let currentChapter = 0;

  for (const sec of sections) {
    if (!sec.content?.trim()) continue;

    if (sec.kind === "introduction") {
      children.push(chapterTitle("ВВЕДЕНИЕ"));
    } else if (sec.kind === "conclusion") {
      children.push(chapterTitle("ЗАКЛЮЧЕНИЕ"));
    } else if (sec.kind === "bibliography") {
      children.push(chapterTitle("СПИСОК ИСПОЛЬЗОВАННЫХ ИСТОЧНИКОВ"));
      for (const part of sec.content.split(/\n\n+/).filter(Boolean)) {
        const isGroup = /^[\u0400-\u04FFA-Z][\u0400-\u04FFA-Za-z\s-]+$/.test(part.trim()) && part.length < 60;
        children.push(
          isGroup
            ? new Paragraph({
                spacing: { before: 200, after: 120, line: 360 },
                children: [
                  new TextRun({
                    text: sanitizeDocxText(part),
                    font: "Times New Roman",
                    size: 28,
                    bold: true,
                  }),
                ],
              })
            : bodyPara(part, { indent: false })
        );
      }
      continue;
    } else if (sec.kind === "section" && sec.chapterNum && sec.chapterNum !== currentChapter) {
      currentChapter = sec.chapterNum;
      const ch = outline?.chapters.find((c) => c.number === currentChapter);
      if (ch) children.push(chapterTitle(ch.title.toUpperCase()));
    }

    if (sec.kind === "section" || sec.kind === "chapter_summary") {
      children.push(sectionTitle(sec.title));
    }

    for (const part of sec.content.split(/\n\n+/).filter(Boolean)) {
      if (isJunkParagraph(part)) continue;
      children.push(bodyPara(stripMarkdown(part)));
    }

    const secFigures = figures.filter((f) => f.sectionId === sec.id);
    for (const fig of secFigures) {
      const data = fig.dataJson;
      if (fig.kind === "table" && isTableData(data)) {
        tableNum++;
        const tableData = data as TableFigureData;
        const normalized = normalizeTableData(tableData);
        children.push(tableCaption(tableNum, contextualCaption(fig.caption, "table", sec.title)));
        children.push(buildTable(normalized.headers, normalized.rows));
        children.push(sourceNote(tableData.sourceNote));
      } else if (fig.kind === "chart" && isChartData(data)) {
        chartNum++;
        try {
          const png = await chartToPng(data);
          children.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 120, after: 60, line: 240 },
              children: [
                new ImageRun({
                  data: png,
                  transformation: { width: 480, height: 260 },
                }),
              ],
            })
          );
        } catch {
          children.push(bodyPara(`[Диаграмма: ${fig.caption}]`));
        }
        children.push(chartCaption(chartNum, contextualCaption(fig.caption, "chart", sec.title)));
      }
    }
  }

  if (outline?.appendices?.length) {
    children.push(chapterTitle("ПРИЛОЖЕНИЯ"));
    for (const app of outline.appendices) {
      children.push(sectionTitle(app.title));
      children.push(bodyPara("Материалы представлены в электронном виде."));
    }
  }

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: "Times New Roman", size: 28, language: { value: "ru-RU" } },
          paragraph: { spacing: { line: 360 } },
        },
      },
    },
    sections: [
      {
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    font: COMPLIANCE.font,
                    size: COMPLIANCE.bodySizeHalfPoints,
                  }),
                ],
              }),
            ],
          }),
        },
        properties: {
          page: {
            size: {
              width: convertMillimetersToTwip(210),
              height: convertMillimetersToTwip(297),
            },
            margin: MARGIN,
          },
        },
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}
