// @ts-nocheck
import { normalizeAuthors } from "../../adapters/verification.adapter";

export interface AuthorVerificationResult {
  score: number;
  explain: string[];
}

export function verifyAuthors(input: { authors: string[]; resolvedAuthors?: string[] }): AuthorVerificationResult {
  const authors = normalizeAuthors(input.resolvedAuthors?.length ? input.resolvedAuthors : input.authors);
  const explain: string[] = [];

  if (!authors.length) {
    explain.push("Авторы не указаны");
    return { score: 35, explain };
  }

  let score = 50;
  if (authors.length >= 2) score += 10;
  if (authors.length >= 4) score += 5;

  const hasCyrillic = authors.some((a) => /[а-яё]/i.test(a));
  const hasLatin = authors.some((a) => /[a-z]/i.test(a));
  if (hasCyrillic && hasLatin) score += 5;

  const wellFormed = authors.filter((a) => a.split(/\s+/).length >= 2).length;
  score += Math.min(15, wellFormed * 5);

  score = Math.min(100, score);
  explain.push(`Авторов: ${authors.length} (${authors.slice(0, 3).join(", ")}${authors.length > 3 ? "…" : ""})`);
  return { score, explain };
}
