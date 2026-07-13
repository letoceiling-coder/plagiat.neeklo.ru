// @ts-nocheck
export function extractSummary(excerpt: string, title: string): string {
  const text = (excerpt || title).trim();
  if (!text) return title;

  const sentences = text.split(/(?<=[.!?])\s+/).filter((s) => s.length > 20);
  if (sentences.length >= 2) return sentences.slice(0, 2).join(" ");
  if (sentences.length === 1) return sentences[0];
  return text.slice(0, 320).trim() + (text.length > 320 ? "…" : "");
}
