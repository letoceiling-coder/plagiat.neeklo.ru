// @ts-nocheck
import type { WritingPackage } from "../shared/types/writing.types";

/** Resolves all citation labels for section text and citationsUsed payload. */
export function resolveSectionCitations(writingPackage: WritingPackage): {
  labels: string[];
  formatted: Array<{ label: string; title: string; inline: string }>;
} {
  const citations = writingPackage.citations;
  const labels = citations.map((c) => c.label);
  const formatted = citations.map((c, i) => ({
    label: c.label,
    title: c.title,
    inline: `${c.title} (${c.authors.join(", ")}, ${c.year})`,
    prose: `источник ${i + 1}`,
  }));
  return { labels, formatted };
}

export function buildCitationParagraph(formatted: Array<{ label: string; inline: string }>): string {
  if (!formatted.length) return "";
  return (
    `Список ссылок и источников (${formatted.map((c) => c.label).join(", ")}): ` +
    `${formatted.map((c) => c.inline).join("; ")}.`
  );
}

export function embedCitationMarkers(text: string, labels: string[]): string {
  if (!labels.length) return text;
  const marker = labels.map((l) => l).join(", ");
  if (text.includes(labels[0] ?? "")) return text;
  return `${text} Обоснование подтверждается источниками ${marker}.`;
}
