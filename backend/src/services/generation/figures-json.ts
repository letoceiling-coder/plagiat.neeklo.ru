import { normalizeTableData } from "./table-normalize";
import type { ChartFigureData, TableFigureData } from "./types";

export type ParsedFigure = {
  kind: string;
  caption: string;
  data: TableFigureData | ChartFigureData;
  ref?: number;
};

type RawFigure = {
  kind?: string;
  caption?: string;
  sourceRef?: number;
  ref?: number;
  formula?: string;
  note?: string;
  headers?: unknown;
  rows?: unknown;
  type?: string;
  labels?: string[];
  series?: Array<{ name: string; values: number[] }>;
};

const FIGURE_KIND_RE = /["']kind["']\s*:\s*["'](?:table|chart)["']/i;

function findBalancedJsonArray(text: string, start: number): { json: string; end: number } | null {
  if (text[start] !== "[") return null;
  let depth = 0;
  let inString = false;
  let escape = false;

  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (c === "\\") {
      escape = true;
      continue;
    }
    if (c === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (c === "[") depth++;
    if (c === "]") {
      depth--;
      if (depth === 0) return { json: text.slice(start, i + 1), end: i + 1 };
    }
  }
  return null;
}

function parseFigureArray(json: string): ParsedFigure[] {
  let arr: RawFigure[];
  try {
    arr = JSON.parse(json) as RawFigure[];
  } catch {
    return [];
  }
  if (!Array.isArray(arr)) return [];

  const figures: ParsedFigure[] = [];
  for (const f of arr) {
    if (f.kind === "chart") {
      figures.push({
        kind: "chart",
        caption: f.caption || "Рисунок",
        data: { type: (f.type as "bar") || "bar", labels: f.labels ?? [], series: f.series ?? [] },
        ref: f.ref ?? f.sourceRef,
      });
      continue;
    }
    if (f.kind !== "table") continue;

    const table = normalizeTableData({ headers: f.headers, rows: f.rows });
    if (!table.headers.length && !table.rows.length) continue;

    const formula = f.note ?? f.formula ?? "Составлено автором на основе сравнительного анализа литературы";
    figures.push({
      kind: "table",
      caption: f.caption || "Таблица",
      data: {
        ...table,
        sourceRef: f.ref ?? f.sourceRef,
        sourceNote: formula,
        formula,
      },
      ref: f.ref ?? f.sourceRef,
    });
  }
  return figures;
}

/** Извлекает inline JSON-массивы таблиц/графиков из текста LLM */
export function extractInlineFiguresJson(text: string): { text: string; figures: ParsedFigure[] } {
  const figures: ParsedFigure[] = [];
  const removals: Array<{ start: number; end: number }> = [];

  let searchFrom = 0;
  while (searchFrom < text.length) {
    const idx = text.indexOf("[{", searchFrom);
    if (idx === -1) break;

    const snippet = text.slice(idx, idx + 300);
    if (!FIGURE_KIND_RE.test(snippet)) {
      searchFrom = idx + 1;
      continue;
    }

    const balanced = findBalancedJsonArray(text, idx);
    if (!balanced) {
      searchFrom = idx + 1;
      continue;
    }

    const parsed = parseFigureArray(balanced.json);
    if (!parsed.length) {
      searchFrom = idx + 1;
      continue;
    }

    let removeStart = idx;
    const prefix = text.slice(Math.max(0, idx - 24), idx);
    const prefixMatch = prefix.match(/(?:FIGURES_JSON\s*:?\s*|json\s*)$/i);
    if (prefixMatch) removeStart = idx - prefixMatch[0].length;

    removals.push({ start: removeStart, end: balanced.end });
    figures.push(...parsed);
    searchFrom = balanced.end;
  }

  let out = text;
  for (const r of removals.sort((a, b) => b.start - a.start)) {
    out = out.slice(0, r.start) + out.slice(r.end);
  }

  return { text: out.replace(/\n{3,}/g, "\n\n").trim(), figures };
}

/** Удаляет утечки JSON-таблиц и префиксы json / FIGURES_JSON */
export function stripFigureJsonLeaks(text: string): string {
  let out = text;
  let prev = "";
  while (out !== prev) {
    prev = out;
    out = extractInlineFiguresJson(out).text;
  }

  return out
    .replace(/FIGURES_JSON\s*:?\s*[\s\S]*$/i, "")
    .replace(/FIGURES_JSON\s*:?\s*/gi, "")
    .replace(/\bjson\s+(?=\[\s*\{)/gi, "")
    .replace(/\[\s*\{\s*["']kind["']\s*:\s*["'](?:table|chart)["'][\s\S]*?\}\s*\]/gi, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function containsFigureJsonLeak(text: string): boolean {
  return FIGURE_KIND_RE.test(text) || /\bFIGURES_JSON\b/i.test(text) || /\bjson\s+\[\s*\{/i.test(text);
}

export function parseFiguresFromMarker(raw: string): { text: string; figures: ParsedFigure[] } {
  const marker = "FIGURES_JSON";
  const idx = raw.indexOf(marker);
  const text = idx === -1 ? raw.trim() : raw.slice(0, idx).trim();
  if (idx === -1) return { text, figures: [] };

  const jsonPart = raw.slice(idx + marker.length).replace(/^[\s:]+/, "").trim();
  const start = jsonPart.indexOf("[");
  const end = jsonPart.lastIndexOf("]");
  if (start === -1) return { text, figures: [] };

  const figures = parseFigureArray(jsonPart.slice(start, end + 1));
  return { text, figures };
}
