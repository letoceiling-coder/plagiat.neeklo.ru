import {
  AlignmentType,
  Document,
  HeadingLevel,
  LevelFormat,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  convertMillimetersToTwip,
} from "docx";
import type { DocBlock } from "../extract";
import { fixMojibakeText } from "../generation/mojibake";

const HEADING_MAP: Record<number, (typeof HeadingLevel)[keyof typeof HeadingLevel]> = {
  1: HeadingLevel.HEADING_1,
  2: HeadingLevel.HEADING_2,
  3: HeadingLevel.HEADING_3,
  4: HeadingLevel.HEADING_4,
  5: HeadingLevel.HEADING_5,
  6: HeadingLevel.HEADING_6,
};

const BULLET_REF = "bullet-list";
const PAGE = {
  width: convertMillimetersToTwip(210),
  height: convertMillimetersToTwip(297),
  margin: {
    top: convertMillimetersToTwip(20),
    right: convertMillimetersToTwip(15),
    bottom: convertMillimetersToTwip(20),
    left: convertMillimetersToTwip(30),
  },
};

/** Убирает символы, недопустимые в XML Word, и нормализует пробелы. */
export function sanitizeDocxText(text: string | number | null | undefined): string {
  return fixMojibakeText(String(text ?? ""))
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
    .replace(/[\uD800-\uDFFF]/g, "")
    .replace(/\uFFFD/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/\*\*/g, "")
    .replace(/^#{1,6}\s+/gm, "")
    .trim();
}

function tableFrom(rows: string[][]): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: rows.map(
      (r) =>
        new TableRow({
          children: r.map(
            (cell) =>
              new TableCell({
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: sanitizeDocxText(cell), font: "Times New Roman", size: 24 })],
                  }),
                ],
              })
          ),
        })
    ),
  });
}

function bodyParagraph(text: string): Paragraph {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { after: 200 },
    indent: { firstLine: convertMillimetersToTwip(12.5) },
    children: [new TextRun({ text, font: "Times New Roman", size: 24 })],
  });
}

/*
 * Генерирует .docx, совместимый с Word и WordPad:
 * A4, Times New Roman 12pt, корректные списки, без битых символов.
 */
export async function generateDocx(
  blocks: DocBlock[],
  meta?: { title?: string; author?: string | null }
): Promise<Buffer> {
  const children: (Paragraph | Table)[] = [];

  const title = meta?.title ? sanitizeDocxText(meta.title) : "";
  if (title && title.length <= 200) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.TITLE,
        alignment: AlignmentType.CENTER,
        spacing: { after: 300 },
        children: [new TextRun({ text: title, font: "Times New Roman", size: 28, bold: true })],
      })
    );
  }

  for (const b of blocks) {
    if (b.type === "table") {
      if (b.rows && b.rows.length) children.push(tableFrom(b.rows));
      children.push(new Paragraph({ text: "" }));
      continue;
    }

    const text = sanitizeDocxText(b.text);
    if (!text) continue;

    if (b.type === "heading") {
      children.push(
        new Paragraph({
          heading: HEADING_MAP[b.level ?? 1] ?? HeadingLevel.HEADING_2,
          spacing: { before: 240, after: 120 },
          children: [new TextRun({ text, font: "Times New Roman", size: 28, bold: true })],
        })
      );
    } else if (b.type === "list_item") {
      children.push(
        new Paragraph({
          numbering: { reference: BULLET_REF, level: 0 },
          spacing: { after: 80 },
          children: [new TextRun({ text, font: "Times New Roman", size: 24 })],
        })
      );
    } else {
      // Абзац с переносами строк разбиваем на отдельные абзацы — так надёжнее для WordPad.
      const parts = text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
      for (const part of parts) children.push(bodyParagraph(part));
    }
  }

  const doc = new Document({
    creator: meta?.author || "Antiplagiat Rewrite Service",
    title: title || "Переработанный документ",
    styles: {
      default: {
        document: {
          run: { font: "Times New Roman", size: 24, language: { value: "ru-RU" } },
          paragraph: { spacing: { line: 276 } },
        },
      },
    },
    numbering: {
      config: [
        {
          reference: BULLET_REF,
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: "\u2022",
              alignment: AlignmentType.LEFT,
              style: {
                paragraph: {
                  indent: { left: convertMillimetersToTwip(10), hanging: convertMillimetersToTwip(5) },
                },
              },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: PAGE.width, height: PAGE.height },
            margin: PAGE.margin,
          },
        },
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}
