// @ts-nocheck
import type { GoldenBenchmarkCase } from "../shared/types/writer-quality.types";
import type { WriterMvpOutput } from "../shared/types/writer-mvp.types";

export function validateStructure(text: string, golden: GoldenBenchmarkCase): { score: number; issues: string[] } {
  const issues: string[] = [];
  const paragraphs = text.split(/\n\n+/).filter((p) => p.trim().length > 20);
  let score = 50;
  if (paragraphs.length >= 3) score += 20;
  else issues.push("Expected at least 3 paragraphs");
  if (paragraphs.length >= 4) score += 10;

  for (const marker of golden.expectations.expectedStructure) {
    const found =
      text.toLowerCase().includes(marker.slice(0, 8).toLowerCase()) ||
      (marker.includes("вывод") && /таким образом|в заключение/i.test(text));
    if (found) score += 5;
    else issues.push(`Missing structure marker: ${marker}`);
  }
  return { score: Math.min(100, score), issues };
}

export function validateSectionCompleteness(
  output: WriterMvpOutput,
  golden: GoldenBenchmarkCase
): { score: number; issues: string[] } {
  const issues: string[] = [];
  let score = 60;
  if (output.sectionTitle) score += 10;
  if (output.generatedText.length > 100) score += 15;
  if (golden.chapterPlan.sections[0]?.title && output.generatedText.includes(golden.topic.slice(0, 15))) {
    score += 15;
  } else {
    issues.push("Topic not reflected in section text");
  }
  return { score: Math.min(100, score), issues };
}

export function validateSectionConsistency(output: WriterMvpOutput): { score: number; issues: string[] } {
  const issues: string[] = [];
  let score = 100;
  if (/глава\s+[2-9]/i.test(output.generatedText)) {
    score -= 25;
    issues.push("Cross-chapter reference detected");
  }
  if (/раздел\s+[2-9]\.[0-9]/i.test(output.generatedText)) {
    score -= 15;
    issues.push("Possible cross-section reference");
  }
  if (output.sectionId && !output.sectionId.startsWith("sec")) {
    score -= 10;
    issues.push("Unexpected sectionId format");
  }
  return { score: Math.max(0, score), issues };
}
