import { describe, it, expect } from "vitest";
import { generateDocx } from "../src/services/docxgen";
import { extractDocx } from "../src/services/extract";
import type { DocBlock } from "../src/services/extract";
import { mapLimit } from "../src/utils/pool";

describe("извлечение структуры (таблицы, списки, защита разделов)", () => {
  it("сохраняет таблицы и списки при roundtrip docx -> extract", async () => {
    const blocks: DocBlock[] = [
      { type: "heading", level: 1, text: "Результаты" },
      { type: "paragraph", text: "Ниже приведены данные эксперимента в табличной форме." },
      { type: "list_item", text: "Первый пункт перечисления", ordered: false },
      { type: "list_item", text: "Второй пункт перечисления", ordered: false },
      { type: "table", text: "", rows: [["A", "B"], ["1", "2"]] },
    ];
    const buf = await generateDocx(blocks, { title: "Док" });
    const doc = await extractDocx(buf);
    expect(doc.blocks.some((b) => b.type === "list_item")).toBe(true);
    expect(doc.blocks.some((b) => b.type === "table")).toBe(true);
    const table = doc.blocks.find((b) => b.type === "table");
    expect(table?.protectedBlock).toBe(true);
  });

  it("помечает раздел «Список литературы» как защищённый", async () => {
    const blocks: DocBlock[] = [
      { type: "paragraph", text: "Основной текст работы для проверки." },
      { type: "heading", level: 1, text: "Список литературы" },
      { type: "paragraph", text: "1. Иванов И.И. Книга. — М.: Изд-во, 2020. — 200 с." },
    ];
    const buf = await generateDocx(blocks);
    const doc = await extractDocx(buf);
    const afterHeading = doc.blocks.filter(
      (b) => b.type === "paragraph" && /Иванов/.test(b.text)
    );
    expect(afterHeading.length).toBeGreaterThan(0);
    expect(afterHeading.every((b) => b.protectedBlock)).toBe(true);
  });
});

describe("mapLimit (пул параллелизма)", () => {
  it("сохраняет порядок результатов при ограниченном параллелизме", async () => {
    const input = [5, 1, 3, 2, 4];
    const out = await mapLimit(input, 2, async (n) => {
      await new Promise((r) => setTimeout(r, n));
      return n * 10;
    });
    expect(out).toEqual([50, 10, 30, 20, 40]);
  });
});
