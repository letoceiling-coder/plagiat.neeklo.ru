// @ts-nocheck
import type { WritingPackage } from "../shared/types/writing.types";
import type { TokenDistribution } from "../shared/types/generation-intelligence.types";

export function planTaskTokens(pkg: WritingPackage): { input: number; output: number } {
  const input = pkg.tokenBudget.used;
  const targetWords = pkg.sectionPlan?.targetWords ?? Math.round(pkg.tokenBudget.maxOutput * 0.15);
  const output = Math.min(pkg.tokenBudget.maxOutput, Math.max(512, Math.round(targetWords * 1.35)));
  return { input, output };
}

export function buildTokenDistribution(
  tasks: Array<{ writingPackage: WritingPackage; tokenBudget: { used: number; maxOutput: number } }>
): TokenDistribution {
  const byChapter: Record<string, { input: number; output: number }> = {};
  const byKind: Record<string, { input: number; output: number }> = {};
  let totalInput = 0;
  let totalOutput = 0;

  for (const t of tasks) {
    const { input, output } = planTaskTokens(t as unknown as WritingPackage);
    totalInput += input;
    totalOutput += output;
    const chKey = String(t.writingPackage.chapterNum ?? "misc");
    byChapter[chKey] = byChapter[chKey] ?? { input: 0, output: 0 };
    byChapter[chKey]!.input += input;
    byChapter[chKey]!.output += output;
    const kind = t.writingPackage.kind;
    byKind[kind] = byKind[kind] ?? { input: 0, output: 0 };
    byKind[kind]!.input += input;
    byKind[kind]!.output += output;
  }

  const n = tasks.length || 1;
  return {
    totalInput,
    totalOutput,
    byChapter,
    byKind,
    avgInputPerTask: Math.round(totalInput / n),
    avgOutputPerTask: Math.round(totalOutput / n),
  };
}

export function fitsTokenCap(distribution: TokenDistribution, cap: number): boolean {
  return distribution.totalInput + distribution.totalOutput <= cap;
}
