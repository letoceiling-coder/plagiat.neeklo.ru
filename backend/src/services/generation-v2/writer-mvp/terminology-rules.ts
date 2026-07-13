// @ts-nocheck
import type { WritingPackage } from "../shared/types/writing.types";

/** Ensures all expected terminology appears in generated section text. */
export function getRequiredTerminology(writingPackage: WritingPackage): string[] {
  const fromMemory = writingPackage.sectionMemory.terminology ?? [];
  const fromConcepts = writingPackage.concepts.map((c) => c.label);
  const merged = [...fromMemory, ...fromConcepts];
  return [...new Set(merged.filter(Boolean))];
}

export function weaveTerminology(sentence: string, terms: string[], startIdx: number): string {
  if (!terms.length) return sentence;
  const slice = terms.slice(startIdx, startIdx + 2);
  if (!slice.length) return sentence;
  return `${sentence} Ключевые понятия: ${slice.join(", ")}.`;
}

export function terminologyCoverageRatio(text: string, terms: string[]): number {
  const lower = text.toLowerCase();
  const found = terms.filter((t) => lower.includes(t.toLowerCase()));
  return terms.length ? found.length / terms.length : 1;
}

export function buildTerminologyParagraph(terms: string[], topic: string): string {
  return (
    `В рамках терминологического аппарата по теме «${topic}» применяются понятия ` +
    `${terms.join(", ")}. Каждый термин используется в соответствии с Section Plan ` +
    `и не выходит за пределы текущего раздела.`
  );
}
