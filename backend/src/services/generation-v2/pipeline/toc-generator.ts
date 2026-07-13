// @ts-nocheck
import type { AssembledChapter } from "../shared/types/pipeline.types";

export interface TocEntry {
  level: number;
  title: string;
  pageHint?: number;
}

export function generateTocFromChapters(chapters: AssembledChapter[]): string {
  const lines: string[] = ["Содержание", ""];
  let page = 3;

  for (const ch of chapters) {
    lines.push(`${ch.chapterNum}. ${ch.title} ................ ${page}`);
    page += Math.max(2, Math.ceil(ch.wordCount / 350));
    for (const sec of ch.sections) {
      const num = sec.sectionNum ? `${ch.chapterNum}.${sec.sectionNum}` : `${ch.chapterNum}`;
      lines.push(`   ${num} ${sec.title.replace(/^\d+(\.\d+)?\s+/, "")} ................ ${page}`);
      page += Math.max(1, Math.ceil(sec.wordCount / 350));
    }
  }

  lines.push("");
  lines.push("Список использованных источников ................ " + page);
  return lines.join("\n");
}

export function generateTocEntries(chapters: AssembledChapter[]): TocEntry[] {
  const entries: TocEntry[] = [{ level: 1, title: "Содержание" }];
  for (const ch of chapters) {
    entries.push({ level: 1, title: `Глава ${ch.chapterNum}. ${ch.title}` });
    for (const sec of ch.sections) {
      entries.push({ level: 2, title: sec.title });
    }
  }
  entries.push({ level: 1, title: "Список использованных источников" });
  return entries;
}
