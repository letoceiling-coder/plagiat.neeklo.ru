import { describe, it, expect } from "vitest";
import { generateDocx } from "../src/services/docxgen";
import { extractDocx } from "../src/services/extract";
import type { DocBlock } from "../src/services/extract";

const blocks: DocBlock[] = [
  { type: "heading", level: 1, text: "Введение в тему исследования" },
  { type: "paragraph", text: "Первый абзац содержательного текста для проверки генерации документа." },
  { type: "heading", level: 2, text: "Постановка задачи" },
  { type: "paragraph", text: "Второй абзац с описанием задачи и используемых методов работы." },
];

describe("docxgen + extract (roundtrip)", () => {
  it("генерирует валидный .docx (zip-сигнатура PK)", async () => {
    const buf = await generateDocx(blocks, { title: "Тестовый документ" });
    expect(Buffer.isBuffer(buf)).toBe(true);
    expect(buf.length).toBeGreaterThan(1000);
    expect(buf[0]).toBe(0x50); // P
    expect(buf[1]).toBe(0x4b); // K
  });

  it("извлекает текст обратно из сгенерированного .docx", async () => {
    const buf = await generateDocx(blocks, { title: "Тестовый документ" });
    const doc = await extractDocx(buf);
    expect(doc.blocks.length).toBeGreaterThan(0);
    expect(doc.text).toContain("Постановка задачи");
    expect(doc.text).toContain("содержательного текста");
    expect(doc.pages).toBeGreaterThanOrEqual(1);
  });
});
