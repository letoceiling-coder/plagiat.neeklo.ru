import { describe, it, expect } from "vitest";
import { splitIntoBlocks, wordCount } from "../src/utils/text";
import { finalizeSectionText } from "../src/services/generation/text-cleanup";

describe("splitIntoBlocks", () => {
  it("разбивает текст на блоки, не превышая максимум", () => {
    const para = "Предложение номер один. ".repeat(40);
    const text = Array.from({ length: 10 }, () => para).join("\n\n");
    const blocks = splitIntoBlocks(text, 2500, 3000);
    expect(blocks.length).toBeGreaterThan(0);
    expect(blocks.every((b) => b.text.length <= 3200)).toBe(true);
  });

  it("режет сверхдлинный абзац по предложениям", () => {
    const huge = "Это предложение. ".repeat(500);
    const blocks = splitIntoBlocks(huge, 2500, 3000);
    expect(blocks.length).toBeGreaterThan(1);
  });

  it("wordCount считает слова", () => {
    expect(wordCount("раз два три")).toBe(3);
  });
});

describe("generation text cleanup", () => {
  it("does not crash when generated content is an object", () => {
    const cleaned = finalizeSectionText({
      text: "## Заголовок\n\nОсновной текст без служебных данных.",
    });

    expect(cleaned).toContain("Основной текст");
    expect(cleaned).not.toContain("##");
  });

  it("strips JSON and source markers from generated content", () => {
    const cleaned = finalizeSectionText(
      'Текст раздела. SourceRef: [1]\n\n```json\n[{"kind":"table","caption":"x"}]\n```\nFIGURES_JSON [{"kind":"table"}]'
    );

    expect(cleaned).toBe("Текст раздела.");
  });
});
