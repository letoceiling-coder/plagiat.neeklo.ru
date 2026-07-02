/* Утилиты работы с текстом: разбивка на блоки по абзацам. */

export interface TextBlock {
  index: number;
  text: string;
}

/*
 * Разбивает текст на блоки целевого размера (по умолчанию ~2500 символов),
 * не разрывая абзацы.
 */
export function splitIntoBlocks(text: string, target = 2500, max = 3000): TextBlock[] {
  const paragraphs = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const blocks: TextBlock[] = [];
  let current = "";
  for (const p of paragraphs) {
    if (current && (current.length + p.length + 2 > max ||
      current.length >= target)) {
      blocks.push({ index: blocks.length, text: current });
      current = "";
    }
    // Сверхдлинный абзац режем по предложениям.
    if (p.length > max) {
      const sentences = p.split(/(?<=[.!?])\s+/);
      let chunk = current;
      for (const s of sentences) {
        if (chunk.length + s.length + 1 > max) {
          if (chunk.trim()) blocks.push({ index: blocks.length, text: chunk.trim() });
          chunk = "";
        }
        chunk += (chunk ? " " : "") + s;
      }
      current = chunk;
      continue;
    }
    current += (current ? "\n\n" : "") + p;
  }
  if (current.trim()) blocks.push({ index: blocks.length, text: current.trim() });
  return blocks;
}

export function wordCount(text: string): number {
  return (text.match(/[\p{L}\p{N}]+/gu) || []).length;
}
