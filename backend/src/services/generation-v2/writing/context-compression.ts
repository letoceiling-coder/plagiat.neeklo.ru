// @ts-nocheck
import { CHARS_PER_TOKEN } from "./writing-constants";

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / CHARS_PER_TOKEN);
}

export function estimateJsonTokens(value: unknown): number {
  try {
    return estimateTokens(JSON.stringify(value));
  } catch {
    return 0;
  }
}

export function truncateToTokens(text: string | null | undefined, maxTokens: number): string {
  const safe = text ?? "";
  const maxChars = maxTokens * CHARS_PER_TOKEN;
  if (safe.length <= maxChars) return safe;
  return `${safe.slice(0, maxChars - 1).replace(/\s+\S*$/, "")}…`;
}

export function compressTextList(items: string[], maxTokens: number): string[] {
  const out: string[] = [];
  let used = 0;
  for (const item of items) {
    const t = estimateTokens(item);
    if (used + t > maxTokens) break;
    out.push(item);
    used += t;
  }
  return out;
}
