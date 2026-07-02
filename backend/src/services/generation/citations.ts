import { inTextCitationFromAuthors, normalizeAuthors, stripLatinAuthorDuplicates } from "./author-names";

type SourceLike = {
  authors: string[];
  year: number | null;
  title: string;
};

export function formatInTextCitation(source: SourceLike): string {
  return safeCitationLabel(source);
}

export function stripBracketReferences(text: string): string {
  return stripLatinAuthorDuplicates(
    text
      .replace(/\s*\[(\d{1,2})\]/g, "")
      .replace(/\s*\^\d+\s*/g, " ")
      .replace(/\s{2,}/g, " ")
      .trim()
  );
}

export function buildInTextCitationGuide(sources: SourceLike[]): string {
  return sources
    .slice(0, 25)
    .map((s, i) => `${i + 1}. ${safeCitationLabel(s)} - ${s.title.slice(0, 80)}`)
    .join("\n");
}

function safeCitationLabel(source: SourceLike): string {
  const normalized = normalizeAuthors(source.authors);
  const first = normalized[0] ?? "";
  const family = first.split(/\s+/)[0] ?? "";
  const hasUsableFamily =
    family.length >= 3 &&
    !/^[A-ZА-ЯЁ]\.?$/iu.test(family) &&
    !/^(author|автор)$/iu.test(family);

  if (hasUsableFamily) return inTextCitationFromAuthors(source.authors, source.year);

  const title = source.title
    .replace(/[«»"]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 48);
  return source.year ? `${title} (${source.year})` : title;
}

export function isJunkParagraph(text: string): boolean {
  const t = text.trim();
  if (!t || t.length < 3) return true;
  if (/SourceRef|sourceRef|FIGURES_JSON/i.test(t)) return true;
  if (/\[\s*\{\s*["']kind["']\s*:\s*["'](?:table|chart)["']/i.test(t)) return true;
  if (/^\s*json\s+\[/i.test(t)) return true;
  if (/^\s*\|/.test(t) || /\|\s*[-—]{2,}\s*\|/.test(t)) return true;
  if ((t.match(/\|/g) ?? []).length >= 3) return true;
  if (/^[\|\s\-—:]+$/.test(t)) return true;
  return false;
}
