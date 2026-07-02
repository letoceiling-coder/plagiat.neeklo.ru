import mammoth from "mammoth";
// pdf-parse экспортируется как CommonJS-функция.
import pdfParse from "pdf-parse";

export type BlockType = "heading" | "paragraph" | "list_item" | "table";

export interface DocBlock {
  type: BlockType;
  level?: number; // для заголовков 1..6
  text: string; // основной текст (для таблиц — пусто)
  ordered?: boolean; // для list_item: нумерованный список
  rows?: string[][]; // для table: строки -> ячейки
  /** Блок не подлежит рерайту (список литературы, сноски, цитаты, таблицы). */
  protectedBlock?: boolean;
  /** Причина защиты — для отладки/отчёта. */
  protectedReason?: string;
}

export interface ExtractedDoc {
  blocks: DocBlock[];
  text: string;
  pages: number;
  author?: string | null;
}

// \w не матчит кириллицу в JS-regex, поэтому используем явные диапазоны.
const REFS_HEADING =
  /(список\s+(использован[а-яё]*\s+)?(источник[а-яё]*|литератур[а-яё]*)|библиограф[а-яё]*|references|bibliography)/i;

function decodeHtmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function stripTags(s: string): string {
  return decodeHtmlEntities(s.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
}

/* Преобразует HTML (из mammoth) в последовательность блоков с сохранением структуры. */
function htmlToBlocks(html: string): DocBlock[] {
  const blocks: DocBlock[] = [];
  const re = /<(table|ul|ol|h[1-6]|p)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const tag = m[1].toLowerCase();
    const inner = m[2];

    if (tag === "table") {
      const rows: string[][] = [];
      const trRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
      let tr: RegExpExecArray | null;
      while ((tr = trRe.exec(inner)) !== null) {
        const cells: string[] = [];
        const cellRe = /<(td|th)\b[^>]*>([\s\S]*?)<\/\1>/gi;
        let c: RegExpExecArray | null;
        while ((c = cellRe.exec(tr[1])) !== null) cells.push(stripTags(c[2]));
        if (cells.length) rows.push(cells);
      }
      if (rows.length) {
        blocks.push({ type: "table", text: "", rows, protectedBlock: true, protectedReason: "таблица" });
      }
      continue;
    }

    if (tag === "ul" || tag === "ol") {
      const liRe = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
      let li: RegExpExecArray | null;
      while ((li = liRe.exec(inner)) !== null) {
        const text = stripTags(li[1]);
        if (text) blocks.push({ type: "list_item", text, ordered: tag === "ol" });
      }
      continue;
    }

    const text = stripTags(inner);
    if (!text) continue;
    if (tag.startsWith("h")) {
      blocks.push({ type: "heading", level: Number(tag[1]), text });
    } else {
      blocks.push({ type: "paragraph", text });
    }
  }
  return blocks;
}

/*
 * Помечает блоки, которые нельзя рерайтить:
 *  - всё, что идёт после заголовка «Список литературы/источников»;
 *  - оформленные цитаты (текст целиком в кавычках);
 *  - таблицы (уже помечены).
 */
function markProtected(blocks: DocBlock[]): void {
  let inRefs = false;
  for (const b of blocks) {
    if (b.type === "heading" && REFS_HEADING.test(b.text)) {
      inRefs = true;
      continue;
    }
    // Новый заголовок верхнего уровня может завершить раздел литературы —
    // но обычно список идёт в конце, поэтому оставляем inRefs до конца документа.
    if (inRefs) {
      b.protectedBlock = true;
      b.protectedReason = "список литературы";
      continue;
    }
    if (b.type === "paragraph") {
      const t = b.text.trim();
      const isQuote = /^[«"”„].{15,}[»"”“]$/.test(t);
      if (isQuote) {
        b.protectedBlock = true;
        b.protectedReason = "цитата";
      }
    }
  }
}

export async function extractDocx(buffer: Buffer): Promise<ExtractedDoc> {
  const { value: html } = await mammoth.convertToHtml({ buffer });
  let blocks = htmlToBlocks(html);
  if (blocks.length === 0) {
    const raw = await mammoth.extractRawText({ buffer });
    blocks = raw.value
      .split(/\n{1,}/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => ({ type: "paragraph" as const, text: t }));
  }
  markProtected(blocks);
  const text = blocksToText(blocks);
  const author = extractDocxAuthor(buffer);
  return { blocks, text, pages: estimatePages(text), author };
}

export async function extractPdf(buffer: Buffer): Promise<ExtractedDoc> {
  const data = await pdfParse(buffer);
  const paragraphs = data.text
    .split(/\n{2,}/)
    .map((t) => t.replace(/\s+\n/g, " ").trim())
    .filter(Boolean);
  const blocks: DocBlock[] = paragraphs.map((t) => ({ type: "paragraph", text: t }));
  markProtected(blocks);
  const text = blocksToText(blocks);
  return {
    blocks,
    text,
    pages: data.numpages || estimatePages(text),
    author: (data.info && (data.info.Author as string)) || null,
  };
}

export async function extractDocument(
  buffer: Buffer,
  fileType: string
): Promise<ExtractedDoc> {
  if (fileType === "pdf") return extractPdf(buffer);
  return extractDocx(buffer);
}

export function blocksToText(blocks: DocBlock[]): string {
  return blocks
    .map((b) => {
      if (b.type === "table") return (b.rows || []).map((r) => r.join(" | ")).join("\n");
      return b.text;
    })
    .filter(Boolean)
    .join("\n\n");
}

function estimatePages(text: string): number {
  return Math.max(1, Math.round(text.length / 1800));
}

function extractDocxAuthor(buffer: Buffer): string | null {
  try {
    const str = buffer.toString("latin1");
    const m = /<dc:creator>([^<]*)<\/dc:creator>/.exec(str);
    if (m && m[1]) {
      return Buffer.from(m[1], "latin1").toString("utf8").trim() || null;
    }
    return null;
  } catch {
    return null;
  }
}
