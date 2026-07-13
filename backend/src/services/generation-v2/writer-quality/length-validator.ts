// @ts-nocheck
import type { GoldenBenchmarkCase } from "../shared/types/writer-quality.types";
import type { WriterMvpOutput } from "../shared/types/writer-mvp.types";

export function validateLength(
  output: WriterMvpOutput,
  golden: GoldenBenchmarkCase
): { score: number; issues: string[] } {
  const target = golden.expectations.targetWords;
  const actual = output.wordCount;
  const ratio = actual / target;
  const issues: string[] = [];

  let score = 100;
  if (ratio < 0.03) {
    score = 30;
    issues.push(`Too short: ${actual} vs target ${target}`);
  } else if (ratio < 0.1) {
    score = 55;
    issues.push(`Below 10% of target words`);
  } else if (ratio < 0.3) {
    score = 75;
  } else if (ratio > 1.5) {
    score = 80;
    issues.push("Exceeds 150% of target length");
  }

  return { score, issues };
}

export function scoreTerminologyCoverage(
  text: string,
  golden: GoldenBenchmarkCase
): { score: number; issues: string[] } {
  const terms = golden.expectations.expectedTerminology;
  const lower = text.toLowerCase();
  const found = terms.filter((t) => lower.includes(t.toLowerCase()));
  const ratio = found.length / terms.length;
  const issues: string[] = [];
  if (ratio < 0.4) issues.push(`Terminology coverage low: ${found.length}/${terms.length}`);
  return { score: Math.round(ratio * 100), issues };
}

export function scoreClaimsUsage(output: WriterMvpOutput): { score: number; issues: string[] } {
  const issues: string[] = [];
  if (!output.claimsCovered.length) {
    return { score: 40, issues: ["No claims covered"] };
  }
  return { score: Math.min(100, 60 + output.claimsCovered.length * 15), issues };
}

export function scoreEvidenceUsage(output: WriterMvpOutput): { score: number; issues: string[] } {
  const issues: string[] = [];
  const hasEvidenceLang = /источник|обоснован|данным|исследован/i.test(output.generatedText);
  let score = 50;
  if (output.citationsUsed.length) score += 25;
  if (hasEvidenceLang) score += 25;
  else issues.push("No evidence-oriented language");
  return { score: Math.min(100, score), issues };
}
