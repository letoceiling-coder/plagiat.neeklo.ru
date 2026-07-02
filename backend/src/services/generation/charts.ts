/** SVG bar chart + PNG export for DOCX */
import { chromium } from "playwright";
import type { ChartFigureData, TableFigureData } from "./types";

export function chartToSvg(data: ChartFigureData, width = 520, height = 280): string {
  const pad = { t: 30, r: 20, b: 50, l: 50 };
  const innerW = width - pad.l - pad.r;
  const innerH = height - pad.t - pad.b;
  const series = data.series[0];
  if (!series?.values.length) return emptySvg(width, height, "Нет данных");

  const max = Math.max(...data.series.flatMap((s) => s.values), 1);
  const barW = innerW / series.values.length - 8;

  const bars = series.values
    .map((v, i) => {
      const h = (v / max) * innerH;
      const x = pad.l + i * (barW + 8);
      const y = pad.t + innerH - h;
      const label = esc(data.labels[i] ?? String(i + 1));
      return `<rect x="${x}" y="${y}" width="${barW}" height="${h}" fill="#2563eb"/>
        <text x="${x + barW / 2}" y="${height - 12}" text-anchor="middle" font-size="11" font-family="Times New Roman">${label}</text>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <rect width="100%" height="100%" fill="#fff"/>
    <text x="${width / 2}" y="18" text-anchor="middle" font-size="12" font-weight="bold" font-family="Times New Roman">${esc(series.name)}</text>
    ${bars}
  </svg>`;
}

export async function chartToPng(data: ChartFigureData, width = 520, height = 280): Promise<Buffer> {
  const svg = chartToSvg(data, width, height);
  const browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });
  try {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.setContent(
      `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#fff">${svg}</body></html>`,
      { waitUntil: "networkidle" }
    );
    const png = await page.screenshot({ type: "png", clip: { x: 0, y: 0, width, height } });
    return Buffer.from(png);
  } finally {
    await browser.close();
  }
}

function emptySvg(w: number, h: number, msg: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><text x="50%" y="50%" text-anchor="middle">${esc(msg)}</text></svg>`;
}

export function isTableData(d: unknown): d is TableFigureData {
  return Boolean(d && typeof d === "object" && "headers" in d && "rows" in d);
}

export function isChartData(d: unknown): d is ChartFigureData {
  return Boolean(d && typeof d === "object" && "labels" in d && "series" in d);
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function tableHtml(data: TableFigureData): string {
  const head = data.headers.map((h) => `<th>${esc(h)}</th>`).join("");
  const rows = data.rows
    .map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`)
    .join("");
  return `<table border="1" cellpadding="6" style="border-collapse:collapse;width:100%;font-family:'Times New Roman',serif;font-size:12pt">
    <thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`;
}

export function chartHtml(data: ChartFigureData): string {
  return chartToSvg(data);
}
