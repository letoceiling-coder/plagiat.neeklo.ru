// @ts-nocheck
export function detectLanguage(text: string, openAlexLang?: string | null): { language: string; explain: string[] } {
  if (openAlexLang && openAlexLang.length === 2) {
    return { language: openAlexLang, explain: [`Язык из OpenAlex: ${openAlexLang}`] };
  }

  const sample = text.slice(0, 2000);
  const cyr = (sample.match(/[а-яё]/gi) ?? []).length;
  const lat = (sample.match(/[a-z]/gi) ?? []).length;

  if (cyr > lat * 1.2) return { language: "ru", explain: ["Преобладает кириллица — ru"] };
  if (lat > cyr * 1.2) return { language: "en", explain: ["Преобладает латиница — en"] };
  if (cyr > 0 && lat > 0) return { language: "mixed", explain: ["Смешанный текст"] };
  return { language: "unknown", explain: ["Язык не определён"] };
}
