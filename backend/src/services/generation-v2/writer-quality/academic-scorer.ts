// @ts-nocheck
import type { WriterMvpOutput } from "../shared/types/writer-mvp.types";

const ACADEMIC_MARKERS = [
  "рассматривается",
  "анализ",
  "исследование",
  "теоретическ",
  "метод",
  "вывод",
  "таким образом",
  "объект",
  "предмет",
  "показател",
];

const INFORMAL_MARKERS = [/\bлол\b/i, /\bкруто\b/i, /\bжесть\b/i, /!!!+/];

export function scoreAcademicStyle(text: string): { score: number; issues: string[] } {
  const lower = text.toLowerCase();
  const issues: string[] = [];
  let hits = 0;
  for (const m of ACADEMIC_MARKERS) {
    if (lower.includes(m)) hits += 1;
  }
  for (const re of INFORMAL_MARKERS) {
    if (re.test(text)) {
      issues.push("Informal language detected");
      hits -= 2;
    }
  }
  const score = Math.min(100, Math.max(30, 40 + hits * 8));
  return { score, issues };
}

export function scoreCoverage(text: string, keyConcepts: string[]): { score: number; issues: string[] } {
  const lower = text.toLowerCase();
  const found = keyConcepts.filter((c) => lower.includes(c.toLowerCase()));
  const ratio = keyConcepts.length ? found.length / keyConcepts.length : 0.5;
  return {
    score: Math.round(Math.max(40, ratio * 100)),
    issues: ratio < 0.5 ? ["Low concept coverage"] : [],
  };
}
