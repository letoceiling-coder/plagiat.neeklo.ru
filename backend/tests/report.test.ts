import { describe, it, expect } from "vitest";
import { buildReportData, renderReportHtml } from "../src/services/report";
import type { ApResult } from "../src/services/antiplagiat/types";
import type { DocBlock } from "../src/services/extract";
import type { BlockRewrite } from "../src/services/rewrite";

const blocks: DocBlock[] = [
  { type: "heading", level: 1, text: "Введение" },
  { type: "paragraph", text: "Цифровизация играет важную роль в современном образовании сегодня." },
  { type: "heading", level: 1, text: "Глава 1" },
  { type: "paragraph", text: "Информационная система представляет собой совокупность данных." },
];

const before: ApResult = {
  originality: 65.5,
  matches: 30.1,
  citations: 4.4,
  sources: [{ name: "eLIBRARY.RU", url: "https://elibrary.ru", percent: 12.3 }],
  fragments: [
    { text: "Цифровизация играет важную роль в современном образовании сегодня.", type: "ai", reason: "AI-маркер", percent: 2.1 },
    { text: "Информационная система представляет собой совокупность данных.", type: "match", sourceName: "eLIBRARY.RU", reason: "Совпадение", percent: 3.4 },
  ],
};

const after: ApResult = { originality: 78.39, matches: 17.21, citations: 4.4, sources: [], fragments: [] };

const rewriteDetails: BlockRewrite[] = [
  { index: 1, before: "Цифровизация играет важную роль в современном образовании сегодня.", after: "Цифровизация заметно меняет образование.", technique: "humanize", mode: "deai", changed: true },
  { index: 3, before: "Информационная система представляет собой совокупность данных.", after: "Информационная система — это организованный набор данных.", technique: "restructure", mode: "uniqueness", changed: true },
];

describe("buildReportData + renderReportHtml", () => {
  const rd = buildReportData({
    fileName: "test.docx", author: "Автор", pages: 10, mode: "full",
    targetUniqueness: 80, providerAntiplagiat: "Демо", providerAi: "Демо",
    before, after, rewriteDetails, originalBlocks: blocks,
  });

  it("считает дельту оригинальности", () => {
    expect(rd.delta.originality).toBeCloseTo(12.89, 1);
  });

  it("сопоставляет фрагменты с рерайтом (resolved + afterText)", () => {
    expect(rd.fragments).toHaveLength(2);
    expect(rd.fragments.every((f) => f.resolved)).toBe(true);
    expect(rd.fragments[0].afterText).toBeTruthy();
  });

  it("строит тепловую карту по разделам", () => {
    expect(Array.isArray(rd.heatmap)).toBe(true);
  });

  it("итоги рерайта: переработанные блоки и приёмы", () => {
    expect(rd.rewriteSummary.changedBlocks).toBe(2);
    expect(Object.keys(rd.rewriteSummary.techniques).length).toBeGreaterThan(0);
  });

  it("рендерит HTML-отчёт с ключевыми секциями", () => {
    const html = renderReportHtml(rd);
    expect(html).toContain("Отчёт о проверке");
    expect(html).toContain("Оригинальность");
    expect(html).toContain("Самоцитирования");
    expect(html).toContain("Источники совпадений");
    expect(html).toContain("Текстовые совпадения");
    expect(html.length).toBeGreaterThan(2000);
  });
});
