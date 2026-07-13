// @ts-nocheck
import type { AssembledChapter, AssembledSection } from "../shared/types/pipeline.types";
import { mergeSectionGroup } from "./section-merge";
import { countWords } from "../writer-mvp/stub-section-generator";

export function mergeChapters(
  sections: AssembledSection[],
  chapterTitles: Map<number, string>
): AssembledChapter[] {
  const byChapter = new Map<number, AssembledSection[]>();
  for (const s of sections) {
    const list = byChapter.get(s.chapterNum) ?? [];
    list.push(s);
    byChapter.set(s.chapterNum, list);
  }

  return [...byChapter.entries()]
    .sort(([a], [b]) => a - b)
    .map(([chapterNum, chapterSections]) => {
      const sorted = [...chapterSections].sort((a, b) => a.sectionNum - b.sectionNum);
      const mergedText = mergeSectionGroup(sorted);
      return {
        chapterNum,
        title: chapterTitles.get(chapterNum) ?? `Глава ${chapterNum}`,
        sections: sorted,
        mergedText,
        wordCount: countWords(mergedText),
      };
    });
}

export function mergeChaptersToBody(chapters: AssembledChapter[]): string {
  return chapters
    .map((ch) => `Глава ${ch.chapterNum}. ${ch.title}\n\n${ch.mergedText}`)
    .join("\n\n");
}
