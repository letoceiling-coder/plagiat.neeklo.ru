import type { TableFigureData } from "./types";

/** LLM иногда отдаёт строку вместо массива — из-за этого таблица ломается (буквы по ячейкам) */
export function normalizeTableData(raw: {
  headers?: unknown;
  rows?: unknown;
}): TableFigureData {
  let headers: string[];

  if (Array.isArray(raw.headers)) {
    headers = raw.headers.map((h) => String(h ?? "").trim()).filter(Boolean);
  } else if (typeof raw.headers === "string") {
    headers = raw.headers
      .split(/[|;,\t]/)
      .map((h) => h.trim())
      .filter(Boolean);
  } else {
    headers = ["Показатель", "Значение"];
  }

  if (headers.length < 2) headers = ["Показатель", "Значение", "Примечание"].slice(0, Math.max(2, headers.length + 1));

  let rows: string[][] = [];

  if (Array.isArray(raw.rows)) {
    rows = raw.rows.map((row) => {
      if (Array.isArray(row)) {
        return row.map((c) => String(c ?? "").trim());
      }
      if (typeof row === "string") {
        return row.split(/[|;,\t]/).map((c) => c.trim());
      }
      return [String(row ?? "")];
    });
  }

  rows = rows
    .map((row) => {
      const copy = [...row];
      while (copy.length < headers.length) copy.push("");
      return copy.slice(0, headers.length);
    })
    .filter((row) => row.some((c) => c.length > 0));

  if (!rows.length) {
    rows = [headers.map(() => "—")];
  }

  return { headers, rows };
}
