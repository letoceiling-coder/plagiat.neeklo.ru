/** Очистка LLM-текста перед сохранением и экспортом в DOCX */

import { stripBracketReferences } from "./citations";
import { stripLatinAuthorDuplicates } from "./author-names";
import { stripFigureJsonLeaks } from "./figures-json";

function coerceGeneratedText(value: unknown): string {
  if (typeof value === "string") return value;
  if (value == null) return "";
  if (Array.isArray(value)) return value.map(coerceGeneratedText).filter(Boolean).join("\n\n");
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    for (const key of ["text", "content", "body", "markdown", "result"]) {
      const nested = coerceGeneratedText(obj[key]);
      if (nested.trim()) return nested;
    }
    return JSON.stringify(value);
  }
  return String(value);
}

export function stripMarkdown(text: unknown): string {
  const input = coerceGeneratedText(text);
  return input
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/_([^_]+)_/g, "$1")
    .replace(/^\s*[-*•]\s+/gm, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*/g, "")
    .replace(/^\s*#{1,6}\s*/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Убирает дубли заголовка раздела в теле (DOCX добавляет заголовок отдельно) */
export function stripDuplicateSectionHeading(content: unknown, sectionTitle: string): string {
  const title = sectionTitle.trim();
  const numMatch = title.match(/^(\d+(?:\.\d+)*)\s+(.+)$/);
  const bare = numMatch?.[2]?.trim() ?? title;
  const num = numMatch?.[1] ?? "";

  const paras = coerceGeneratedText(content).split(/\n\n+/).filter(Boolean);
  const out: string[] = [];

  for (const para of paras) {
    const cleaned = stripMarkdown(para).trim();
    const norm = cleaned.replace(/\s+/g, " ").toLowerCase();

    if (norm === title.toLowerCase()) continue;
    if (bare && norm === bare.toLowerCase()) continue;
    if (num && norm === `${num} ${bare}`.toLowerCase()) continue;
    if (num && norm.startsWith(`${num} `) && norm.includes(bare.toLowerCase().slice(0, 25))) continue;
    if (/^#{1,4}\s/.test(para.trim())) continue;

    out.push(stripMarkdown(para));
  }

  return out.join("\n\n").trim();
}

/** Артефакты сносок: «ООО 4 КУПИШУЗ», «Методы 2 и», «главе 4 2 ..» */
export function stripInlineFootnoteArtifacts(text: unknown): string {
  let out = coerceGeneratedText(text);

  out = out.replace(/(\b[\p{L}«»][\p{L}«»\-]*)\s+\d{1,2}\s+(?=[\p{L}«»])/gu, "$1 ");
  out = out.replace(/\s+\d{1,2}\s+\.{2,}/g, ".");
  out = out.replace(/\s+\.{2,}/g, ".");
  out = out.replace(/\s+(\d{1,2})\s+\.\s+\./g, ".");

  return out.replace(/\s{2,}/g, " ").trim();
}

export function stripGenerationLeaks(text: unknown): string {
  const input = coerceGeneratedText(text);
  return stripFigureJsonLeaks(
    input
      .replace(/FIGURES_JSON[\s\S]*$/i, "")
      .replace(/^\s*json\s*$/gim, "")
      .replace(/```[\s\S]*?```/g, "")
      .replace(/^\s*\[\s*\{[\s\S]*?\}\s*\]\s*$/gm, "")
      .replace(/\b[Ss]ource[Rr]ef\s*[\[:=][^\n\]]*[\]>]?/gi, "")
      .replace(/\bsourceRef\s*[:=]?\s*\d+/gi, "")
      .replace(/\bformula\s*[:=]\s*["']?[^"'\n]+["']?/gi, "")
      .replace(/\bheaders\s*[:=]\s*\[[^\n]+/gi, "")
      .replace(/\brows\s*[:=]\s*\[[^\n]+/gi, "")
      .replace(/\bcaption\s*[:=]\s*["']?[^"'\n]+["']?/gi, "")
      .replace(/\|\s*[-—]{3,}\s*\|/g, "")
      .replace(/^\s*\|[^\n]+\|\s*$/gm, (line) => {
        if (/^[\|\s\-:]+$/.test(line.replace(/[^|\-:\s]/g, ""))) return "";
        return line.replace(/\|/g, " ").replace(/\s{2,}/g, " ").trim();
      })
      .replace(/\s*\(источник\s+\d{4}\s*г\.\s*[—–-]\s*уточнить автора\)/gi, "")
      .replace(/\s*\(источник\s+\d{4}\s*г\.\)/gi, "")
  );
}

/** Полная санитизация текста раздела перед сохранением / экспортом */
export function finalizeSectionText(content: unknown, sectionTitle?: string): string {
  let out = stripMarkdown(stripGenerationLeaks(content));
  if (sectionTitle) out = stripDuplicateSectionHeading(out, sectionTitle);
  out = stripLatinAuthorDuplicates(stripBracketReferences(out));
  out = stripInlineFootnoteArtifacts(out);
  return out.replace(/\n{3,}/g, "\n\n").trim();
}

export function cleanSectionContent(content: string, sectionTitle: string): string {
  return finalizeSectionText(content, sectionTitle);
}
