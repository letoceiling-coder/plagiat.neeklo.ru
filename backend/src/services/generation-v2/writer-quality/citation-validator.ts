// @ts-nocheck
import type { WriterMvpOutput } from "../shared/types/writer-mvp.types";
import type { GoldenBenchmarkCase } from "../shared/types/writer-quality.types";

/** Rule-based citation validation — no LLM. */
export function validateCitations(
  output: WriterMvpOutput,
  golden: GoldenBenchmarkCase
): { score: number; issues: string[] } {
  const issues: string[] = [];
  const text = output.generatedText;
  const bracketRefs = (text.match(/\[\d+\]/g) ?? []).length;
  const citationsUsed = output.citationsUsed.length;
  const expected = golden.expectations.expectedReferencesCount;

  let score = 40;
  if (citationsUsed > 0) score += 20;
  if (bracketRefs > 0) score += 15;
  if (citationsUsed >= Math.min(expected, 2)) score += 15;
  if (Math.abs(citationsUsed - expected) <= 1) score += 10;
  else issues.push(`Expected ~${expected} references, got ${citationsUsed}`);

  const orphanBrackets = bracketRefs > citationsUsed + 2;
  if (orphanBrackets) {
    score -= 10;
    issues.push("Bracket citations exceed declared citationsUsed");
  }

  return { score: Math.min(100, Math.max(0, score)), issues };
}
