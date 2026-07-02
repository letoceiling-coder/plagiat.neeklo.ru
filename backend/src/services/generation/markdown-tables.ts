import type { TableFigureData } from "./types";

export type ExtractedTable = {
  caption: string;
  headers: string[];
  rows: string[][];
  sourceNote?: string;
};

/** Извлекает markdown-таблицы (| col |) из текста LLM */
export function extractMarkdownTables(text: string): { text: string; tables: ExtractedTable[] } {
  const tables: ExtractedTable[] = [];
  const blocks = text.split(/\n\n+/);
  const kept: string[] = [];

  for (const block of blocks) {
    const trimmed = block.trim();
    if (!isMarkdownTableBlock(trimmed)) {
      kept.push(block);
      continue;
    }

    const parsed = parseMarkdownTableBlock(trimmed);
    if (parsed) {
      tables.push(parsed);
    } else {
      kept.push(block);
    }
  }

  return { text: kept.join("\n\n").trim(), tables };
}

function isMarkdownTableBlock(block: string): boolean {
  const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return false;
  const pipeLines = lines.filter((l) => l.includes("|"));
  return pipeLines.length >= 2 && pipeLines.length >= lines.length * 0.5;
}

function parseMarkdownTableBlock(block: string): ExtractedTable | null {
  const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
  let caption = "Таблица";
  const dataLines: string[] = [];

  for (const line of lines) {
    if (/^таблица\s*\d*[\.\—–-]/i.test(line) && !line.includes("|")) {
      caption = line.replace(/^таблица\s*\d*[\.\—–-]\s*/i, "").trim() || caption;
      continue;
    }
    if (line.includes("|")) dataLines.push(line);
  }

  if (dataLines.length < 2) return null;

  const rows = dataLines
    .filter((l) => !/^[\|\s\-:]+$/.test(l.replace(/[^|\-:\s]/g, "")))
    .map(parsePipeRow)
    .filter((r) => r.some((c) => c.length > 0));

  if (rows.length < 2) return null;

  const headers = rows[0];
  const body = rows.slice(1);

  return {
    caption,
    headers,
    rows: body,
    sourceNote: "Составлено автором на основе сравнительного анализа литературы",
  };
}

function parsePipeRow(line: string): string[] {
  return line
    .replace(/^\|/, "")
    .replace(/\|$/, "")
   .split("|")
    .map((c) => c.trim())
    .filter((c, i, arr) => !(c === "" && i === arr.length - 1));
}

export function toTableFigureData(t: ExtractedTable): TableFigureData {
  return {
    headers: t.headers,
    rows: t.rows,
    sourceNote: t.sourceNote,
    formula: "Составлено автором на основе сравнительного анализа литературы",
  };
}
