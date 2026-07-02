/** Приоритет российских источников для ВКР (Synergy / ГОСТ) */

import type { SourceCandidate } from "./types";

const CYRILLIC = /[\u0400-\u04FF]/;

const RU_TLD = /\.(ru|su|xn--p1ai)(\/|:|$)/i;

const RU_HOST_FRAGMENTS = [
  "cyberleninka.ru",
  "elibrary.ru",
  "urait.ru",
  "dissercat.com",
  "consultant.ru",
  "garant.ru",
  "pravo.gov.ru",
  "audit-it.ru",
  "klerk.ru",
  "cbr.ru",
  "rosstat.gov.ru",
  "minfin.gov.ru",
  "rbc.ru",
  "vedomosti.ru",
  "kommersant.ru",
  "rg.ru",
  "zakon.ru",
  "psyjournals.ru",
  "tadviser.ru",
  "cnews.ru",
  "habr.com/ru",
  "iprbookshop.ru",
  "economy-lib.ru",
  "nep.ru",
  "ssrn.com/ru",
  "elar.urfu.ru",
  "library.ru",
];

const RU_PUBLISHER_MARKERS =
  /москва|м\.:|спб\.|санкт-петербург|юрайт|urait|ленанд|кnoRus|просвещение|владос|дрофа|стандартинформ|финансы и статистика|питер|лаборатория знаний|мозаика-синтез|феникс|акadem/i;

const FOREIGN_PUBLISHER_MARKERS =
  /wiley|springer|elsevier|taylor\s*&?\s*francis|sage publications|harvard|oxford university|cambridge university|mit press|ieee|acm digital|nature publishing|sciencedirect/i;

const FOREIGN_ONLY_DOMAINS =
  /\.(edu|gov)(\/|$)|wiley\.com|springer\.com|elsevier\.com|jstor\.org|researchgate\.net|academia\.edu/i;

type SourceLike = {
  title: string;
  url?: string | null;
  publisher?: string | null;
  authors?: string[];
  sourceType?: string;
  parsedExcerpt?: string | null;
  provider?: string;
};

/** Российский источник: .ru, кириллица, отечественные базы */
export function isRussianSource(s: SourceLike): boolean {
  const url = (s.url ?? "").toLowerCase();
  const title = s.title ?? "";
  const excerpt = s.parsedExcerpt ?? "";
  const publisher = s.publisher ?? "";
  const blob = `${title} ${publisher} ${excerpt}`;

  if (s.sourceType === "law") return true;

  if (RU_TLD.test(url)) return true;
  if (RU_HOST_FRAGMENTS.some((h) => url.includes(h))) return true;

  if (["cyberleninka", "elibrary", "urait", "dissercat", "pravo", "consultant", "garant", "audit-it", "klerk", "cbr", "rosstat", "minfin", "psyjournals"].includes(s.provider ?? "")) {
    return true;
  }

  if (CYRILLIC.test(title) && (CYRILLIC.test(excerpt.slice(0, 300)) || CYRILLIC.test(publisher))) {
    return true;
  }

  if (s.authors?.some((a) => CYRILLIC.test(a))) return true;

  if (RU_PUBLISHER_MARKERS.test(blob)) return true;

  return false;
}

/** Явно зарубежный источник без связи с РФ */
export function isForeignSource(s: SourceLike): boolean {
  if (isRussianSource(s)) return false;

  const url = (s.url ?? "").toLowerCase();
  const blob = `${s.title} ${s.publisher ?? ""} ${s.parsedExcerpt ?? ""}`;

  if (FOREIGN_PUBLISHER_MARKERS.test(blob)) return true;
  if (FOREIGN_ONLY_DOMAINS.test(url)) return true;

  if (!CYRILLIC.test(s.title) && !s.authors?.some((a) => CYRILLIC.test(a))) {
    if (/^https?:\/\/(?:www\.)?[a-z-]+\.(com|org|net|io)\//i.test(url) && !url.includes(".ru")) {
      return true;
    }
  }

  return false;
}

export function russianSourceScore(s: SourceLike): number {
  if (!isRussianSource(s)) return 0;
  let score = 5;
  const url = (s.url ?? "").toLowerCase();
  if (/elibrary|cyberleninka|urait|consultant|pravo\.gov|audit-it|klerk/.test(url)) score += 4;
  if (CYRILLIC.test(s.title)) score += 2;
  if (s.authors?.some((a) => CYRILLIC.test(a))) score += 2;
  if (RU_PUBLISHER_MARKERS.test(`${s.title} ${s.publisher ?? ""}`)) score += 1;
  return score;
}

export function prioritizeRussianSources(candidates: SourceCandidate[]): SourceCandidate[] {
  return [...candidates].sort((a, b) => russianSourceScore(b) - russianSourceScore(a));
}

/** Доля зарубежных источников — не более 15% от минимума */
export function maxForeignSources(minSources: number): number {
  return Math.max(2, Math.floor(minSources * 0.12));
}

export function countForeignSources<T extends SourceLike>(sources: T[]): number {
  return sources.filter((s) => isForeignSource(s)).length;
}

export const RU_SOURCE_POLICY = {
  minRussianShare: 0.85,
  maxForeignCount: maxForeignSources(40),
  preferProviders: ["cyberleninka", "elibrary", "urait", "audit-it", "klerk", "consultant", "garant", "pravo"],
};
