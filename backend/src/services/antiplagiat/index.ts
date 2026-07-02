import { ownEngineAntiplagiat } from "./own-engine";
import { analyzeWithOpenRouter, SERVICE_LABEL } from "./openrouter-check";
import type { ApResult, CheckInput } from "./types";

export * from "./types";
export { SERVICE_LABEL, analyzeWithOpenRouter } from "./openrouter-check";

/** Единственный путь проверки — собственный сервис plagiat.neeklo.ru. */
export async function runAntiplagiatCheck(input: CheckInput): Promise<ApResult> {
  const base = await ownEngineAntiplagiat.check(input);
  const llm = await analyzeWithOpenRouter(input.text);

  if (!llm) return base;

  const originality = round2(base.originality * 0.35 + llm.originality * 0.65);
  const matches = round2(Math.min(55, base.matches * 0.4 + llm.matches * 0.6));
  const citations = round2(Math.max(base.citations, llm.citations));

  const fragmentKeys = new Set<string>();
  const fragments = [...llm.fragments, ...base.fragments]
    .filter((f) => {
      const k = f.text.slice(0, 60).toLowerCase();
      if (fragmentKeys.has(k)) return false;
      fragmentKeys.add(k);
      return true;
    })
    .slice(0, 30);

  const aiScore = round2(Math.max(base.ai?.aiScore ?? 0, llm.aiScore));
  const verdict =
    aiScore >= 45 ? "high" : aiScore >= 25 ? "medium" : (base.ai?.verdict ?? llm.aiVerdict);

  return {
    ...base,
    originality,
    matches,
    citations,
    fragments,
    ai: base.ai
      ? {
          ...base.ai,
          aiScore,
          verdict,
          suspiciousSentences: [
            ...llm.fragments
              .filter((f) => f.type === "ai")
              .map((f) => ({
                text: f.text,
                score: f.percent * 10,
                reason: f.reason,
              })),
            ...base.ai.suspiciousSentences,
          ].slice(0, 12),
        }
      : undefined,
    raw: { llmSummary: llm.summary },
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
