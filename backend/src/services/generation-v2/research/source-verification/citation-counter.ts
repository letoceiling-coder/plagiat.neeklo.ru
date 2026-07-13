// @ts-nocheck
export function normalizeCitationScore(count: number | null): { score: number; explain: string[] } {
  if (count == null) return { score: 40, explain: ["Число цитирований неизвестно"] };
  if (count === 0) return { score: 30, explain: ["0 цитирований"] };
  const score = Math.min(100, Math.round(Math.log10(count + 1) * 28));
  return { score, explain: [`Цитирований: ${count} → score ${score}`] };
}
