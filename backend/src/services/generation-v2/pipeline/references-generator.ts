// @ts-nocheck
import prisma from "../../../lib/prisma";

export interface ReferenceEntry {
  index: number;
  label: string;
  text: string;
  sourceId: string;
}

export async function loadProjectReferences(projectId: string): Promise<ReferenceEntry[]> {
  const sources = await prisma.generationV2Source.findMany({
    where: { projectId, verification: "verified", userExcluded: false },
    orderBy: { createdAt: "asc" },
    select: { id: true, title: true, authors: true, year: true, publisher: true, url: true },
  });

  return sources.map((s, i) => {
    const authors = s.authors?.length ? s.authors.join(", ") : "Автор не указан";
    const year = s.year ? `${s.year}.` : "";
    const pub = s.publisher ? ` — ${s.publisher}` : "";
    const url = s.url ? ` URL: ${s.url}` : "";
    return {
      index: i + 1,
      label: `[${i + 1}]`,
      sourceId: s.id,
      text: `${authors} ${s.title}. ${year}${pub}${url}`.replace(/\s+/g, " ").trim(),
    };
  });
}

export function formatReferencesSection(entries: ReferenceEntry[]): string {
  if (!entries.length) {
    return "Список использованных источников\n\nИсточники формируются по мере верификации в Research pipeline.";
  }
  const lines = entries.map((e) => `${e.index}. ${e.text}`);
  return `Список использованных источников\n\n${lines.join("\n")}`;
}

export function formatInlineReferences(entries: ReferenceEntry[]): string {
  return entries.map((e) => e.label).join(", ");
}
