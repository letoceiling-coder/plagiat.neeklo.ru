/** Приведение имён авторов к русскому формату ГОСТ: Фамилия И.О. */

const KNOWN_AUTHORS: Record<string, string> = {
  "philip kotler": "Котлер Ф.",
  kotler: "Котлер Ф.",
  "philip t. kotler": "Котлер Ф.",
  "gary armstrong": "Армстронг Г.",
  "michael porter": "Портер М.",
  "peter drucker": "Друker П.",
  "peter f. drucker": "Друker П.",
};

const LATIN_FAMILY_MAP: Record<string, string> = {
  kotler: "Котлер",
  porter: "Портер",
  armstrong: "Армстронг",
  drucker: "Друker",
  smith: "Смит",
  brown: "Бraун",
  johnson: "Джonson",
  wilson: "Wilson",
  rogers: "Rogers",
};

const CYRILLIC = /[\u0400-\u04FF]/;

function isMostlyLatin(s: string): boolean {
  const letters = s.match(/[A-Za-z\u0400-\u04FF]/g) ?? [];
  if (!letters.length) return false;
  const latin = letters.filter((c) => /[A-Za-z]/.test(c)).length;
  return latin / letters.length > 0.6;
}

function initialFromName(given: string): string {
  const c = given.replace(/[^A-Za-z]/g, "")[0]?.toUpperCase();
  if (!c) return "";
  const map: Record<string, string> = {
    A: "А.", B: "Б.", C: "К.", D: "Д.", E: "Е.", F: "Ф.", G: "Г.", H: "Х.",
    I: "И.", J: "Дж.", K: "К.", L: "Л.", M: "М.", N: "Н.", O: "О.", P: "П.",
    Q: "К.", R: "Р.", S: "С.", T: "Т.", U: "У.", V: "В.", W: "В.", X: "Кс.",
    Y: "Й.", Z: "З.",
  };
  return map[c] ?? `${c}.`;
}

export function normalizeAuthorName(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, " ");
  if (!trimmed) return "";

  const key = trimmed.toLowerCase();
  if (KNOWN_AUTHORS[key]) return KNOWN_AUTHORS[key];

  if (CYRILLIC.test(trimmed)) return formatRussianName(trimmed);
  if (!isMostlyLatin(trimmed)) return trimmed;

  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return LATIN_FAMILY_MAP[parts[0].toLowerCase()] ?? transliterateSimple(parts[0]);
  }

  const family = parts[parts.length - 1];
  const givenParts = parts.slice(0, -1);
  const ruFamily = LATIN_FAMILY_MAP[family.toLowerCase()] ?? transliterateSimple(family);
  const initials = givenParts.map((g) => initialFromName(g)).join("");
  return `${ruFamily} ${initials}`.trim();
}

function formatRussianName(name: string): string {
  const parts = name.split(/\s+/);
  if (parts.length === 1) return parts[0];
  const family = parts[0];
  const initials = parts
    .slice(1)
    .map((p) => (p.endsWith(".") ? p : `${p[0]?.toUpperCase()}.`))
    .join("");
  return `${family} ${initials}`.trim();
}

function transliterateSimple(word: string): string {
  const map: Record<string, string> = {
    a: "а", b: "б", c: "к", d: "д", e: "е", f: "ф", g: "г", h: "х",
    i: "и", j: "дж", k: "к", l: "л", m: "м", n: "н", o: "о", p: "п",
    q: "к", r: "р", s: "с", t: "т", u: "у", v: "в", w: "в", x: "кс",
    y: "й", z: "з",
  };
  return word
    .split("")
    .map((c) => {
      const l = c.toLowerCase();
      const t = map[l];
      if (!t) return c;
      return c === l ? t : t.charAt(0).toUpperCase() + t.slice(1);
    })
    .join("");
}

export function normalizeAuthors(authors: string[]): string[] {
  return authors.map(normalizeAuthorName).filter(Boolean);
}

export function formatAuthorsGost(authors: string[]): string {
  const norm = normalizeAuthors(authors);
  if (!norm.length) return "";
  if (norm.length === 1) return norm[0];
  if (norm.length <= 3) return norm.join(", ");
  return `${norm[0]} и др.`;
}

export function inTextCitationFromAuthors(authors: string[], year: number | null): string {
  const norm = normalizeAuthors(authors);
  const family = norm[0]?.split(/\s+/)[0] ?? "Автор";
  return year ? `${family} (${year})` : family;
}

export function stripLatinAuthorDuplicates(text: string): string {
  return text
    .replace(/\b([A-Z][a-z]+(?:\s+[A-Z]\.?\s*)?[A-Z][a-z]+)\s*\((\d{4})\)/g, "")
    .replace(/\bet\s+al\./gi, "и др.")
    .replace(/\bSourceRef\b/gi, "")
    .replace(/\bsourceRef\b/gi, "");
}
