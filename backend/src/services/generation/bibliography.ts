import type { GenerationSource } from "@prisma/client";
import { formatAuthorsGost, normalizeAuthors } from "./author-names";
import { fixMojibakeText } from "./mojibake";

type SourceRow = Pick<
  GenerationSource,
  "title" | "authors" | "year" | "publisher" | "url" | "sourceType" | "provider"
>;

function sortKey(s: SourceRow): string {
  const auth = normalizeAuthors(s.authors);
  const title = fixMojibakeText(s.title);
  const family = auth[0]?.split(/\s+/)[0]?.toLowerCase() ?? title.toLowerCase();
  return family;
}

function sortSources(list: SourceRow[]): SourceRow[] {
  return [...list].sort((a, b) => sortKey(a).localeCompare(sortKey(b), "ru"));
}

/** Bibliography: numbered GOST-style list with Russian author formatting. */
export function formatBibliographyGost(sources: SourceRow[]): string {
  const blocks: string[] = [];
  let num = 0;

  const laws = sortSources(sources.filter((s) => s.sourceType === "law"));
  const books = sortSources(
    sources.filter((s) => s.sourceType === "book" || s.sourceType === "dissertation")
  );
  const articles = sortSources(sources.filter((s) => s.sourceType === "article"));
  const web = sortSources(
    sources.filter((s) => !["law", "book", "dissertation", "article"].includes(s.sourceType))
  );

  const emitGroup = (header: string, list: SourceRow[]) => {
    if (!list.length) return;
    blocks.push(header);
    for (const s of list) {
      num++;
      blocks.push(`${num}. ${formatEntry(s)}`);
    }
  };

  emitGroup("Нормативно-правовые акты", laws);
  emitGroup("Книги и учебные издания", books);
  emitGroup("Статьи и публикации", articles);
  emitGroup("Интернет-ресурсы", web);

  if (!num) {
    for (const s of sortSources(sources)) {
      num++;
      blocks.push(`${num}. ${formatEntry(s)}`);
    }
  }

  return blocks.join("\n\n");
}

function formatEntry(s: SourceRow): string {
  const authors = formatAuthorsGost(s.authors);
  const title = fixMojibakeText(s.title);
  const year = s.year ? ` - ${s.year}.` : ".";
  const pub = fixMojibakeText(s.publisher?.trim());
  const url = fixMojibakeText(s.url);

  if (s.sourceType === "law") {
    return `${title}${year}`;
  }

  if (s.sourceType === "article") {
    let line = authors ? `${authors} ${title}` : title;
    if (pub) line += ` // ${pub}${year}`;
    else line += year;
    if (url) line += ` - URL: ${url} (дата обращения: ${accessDate()}).`;
    return line;
  }

  if (authors) {
    let line = `${authors} ${title}`;
    if (pub) line += ` - ${pub}${year}`;
    else line += year;
    if (url) line += ` - URL: ${url} (дата обращения: ${accessDate()}).`;
    return line;
  }

  let line = `${title} : [Электронный ресурс]`;
  if (pub) line += ` // ${pub}${year}`;
  else line += year;
  if (url) line += ` - URL: ${url} (дата обращения: ${accessDate()}).`;
  return line;
}

function accessDate(): string {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
}
