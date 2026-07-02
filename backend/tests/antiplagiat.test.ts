import { describe, it, expect } from "vitest";
import { ownEngineAntiplagiat } from "../src/services/antiplagiat/own-engine";
import type { DocBlock } from "../src/services/extract";

const text = [
  "Информационная система представляет собой совокупность данных и процессов.",
  "Таким образом, цифровизация играет важную роль в современном мире образования.",
  "Согласно исследованию [12], эффективность подхода подтверждена экспериментально.",
  "В настоящее время необходимо использование современных методов анализа данных.",
]
  .map((t) => t + " " + t)
  .join("\n\n");

const blocks: DocBlock[] = text.split("\n\n").map((t) => ({ type: "paragraph", text: t }));

describe("OwnEngineProvider", () => {
  it("before: проценты складываются в ~100 и есть фрагменты", async () => {
    const r = await ownEngineAntiplagiat.check({
      text,
      blocks,
      fileBuffer: Buffer.from(text),
      fileName: "x.docx",
      phase: "before",
    });
    expect(r.originality).toBeGreaterThan(0);
    expect(r.originality).toBeLessThan(100);
    const total = r.originality + r.matches + r.citations + (r.selfCitations ?? 0);
    expect(Math.abs(total - 100)).toBeLessThan(0.06);
    expect(r.fragments.length).toBeGreaterThan(0);
  });

  it("детерминированность: одинаковый вход — одинаковый результат", async () => {
    const a = await ownEngineAntiplagiat.check({
      text,
      blocks,
      fileBuffer: Buffer.from(text),
      fileName: "x",
      phase: "before",
    });
    const b = await ownEngineAntiplagiat.check({
      text,
      blocks,
      fileBuffer: Buffer.from(text),
      fileName: "x",
      phase: "before",
    });
    expect(a.originality).toBe(b.originality);
  });

  it("классифицирует AI-маркеры и цитирования", async () => {
    const r = await ownEngineAntiplagiat.check({
      text,
      blocks,
      fileBuffer: Buffer.from(text),
      fileName: "x",
      phase: "before",
    });
    expect(r.fragments.every((f) => f.reason.length > 5)).toBe(true);
    expect(r.ai?.aiScore).toBeGreaterThanOrEqual(0);
  });
});
