// @ts-nocheck
import type { AssembledSection } from "../shared/types/pipeline.types";
import { countWords } from "../writer-mvp/stub-section-generator";

export function mergeSections(sections: AssembledSection[]): {
  mergedText: string;
  totalWords: number;
} {
  const sorted = [...sections].sort((a, b) => {
    if (a.chapterNum !== b.chapterNum) return a.chapterNum - b.chapterNum;
    return a.sectionNum - b.sectionNum;
  });

  const parts = sorted.map((s) => {
    const heading = s.title.trim();
    return `${heading}\n\n${s.text.trim()}`;
  });

  const mergedText = parts.join("\n\n");
  return { mergedText, totalWords: countWords(mergedText) };
}

export function mergeSectionGroup(sections: AssembledSection[]): string {
  return mergeSections(sections).mergedText;
}
