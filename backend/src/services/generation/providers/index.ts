import { fetchRetry } from "../../../utils/pool";
import type { SourceCandidate } from "../types";

export interface SearchContext {
  topic: string;
  domain: string;
  yearMin: number;
  yearMax: number;
  limit: number;
}

export type SourceProvider = {
  id: string;
  search: (ctx: SearchContext) => Promise<SourceCandidate[]>;
};

function inYearRange(year: number | null, min: number, max: number): boolean {
  if (year == null) return false;
  return year >= min && year <= max;
}

function dedupeKey(s: SourceCandidate): string {
  return `${s.title.toLowerCase().slice(0, 80)}|${s.year ?? ""}|${s.url ?? ""}`;
}

export function dedupeSources(list: SourceCandidate[]): SourceCandidate[] {
  const seen = new Set<string>();
  const out: SourceCandidate[] = [];
  for (const s of list) {
    const k = dedupeKey(s);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(s);
  }
  return out;
}

/** OpenAlex — публикации на русском языке */
export const openAlexRuProvider: SourceProvider = {
  id: "openalex-ru",
  async search(ctx) {
    const q = encodeURIComponent(ctx.topic.slice(0, 200));
    const resp = await fetchRetry(
      `https://api.openalex.org/works?search=${q}&per_page=${Math.min(ctx.limit, 25)}&filter=publication_year:${ctx.yearMin}-${ctx.yearMax},language:ru`,
      { headers: { Accept: "application/json" } },
      { timeoutMs: 30000, retries: 1 }
    );
    if (!resp.ok) return [];
    const data = (await resp.json()) as {
      results?: Array<{
        id?: string;
        title?: string;
        publication_year?: number;
        authorships?: Array<{ author?: { display_name?: string } }>;
        primary_location?: { source?: { display_name?: string }; landing_page_url?: string };
        doi?: string;
      }>;
    };
    return (data.results ?? [])
      .map((w) => ({
        provider: "openalex-ru",
        sourceType: "article" as const,
        title: w.title || "Без названия",
        authors: (w.authorships ?? [])
          .map((a) => a.author?.display_name)
          .filter(Boolean) as string[],
        year: w.publication_year ?? null,
        publisher: w.primary_location?.source?.display_name ?? null,
        url:
          w.primary_location?.landing_page_url ??
          (w.doi ? `https://doi.org/${w.doi.replace(/^https?:\/\/doi.org\//, "")}` : null),
        externalId: w.id ?? null,
      }))
      .filter((s) => inYearRange(s.year, ctx.yearMin, ctx.yearMax));
  },
};

/** OpenAlex — открытый индекс (fallback, низкий приоритет) */
export const openAlexProvider: SourceProvider = {
  id: "openalex",
  async search(ctx) {
    const q = encodeURIComponent(ctx.topic.slice(0, 200));
    const resp = await fetchRetry(
      `https://api.openalex.org/works?search=${q}&per_page=${Math.min(ctx.limit, 25)}&filter=publication_year:${ctx.yearMin}-${ctx.yearMax}`,
      { headers: { Accept: "application/json" } },
      { timeoutMs: 30000, retries: 1 }
    );
    if (!resp.ok) return [];
    const data = (await resp.json()) as {
      results?: Array<{
        id?: string;
        title?: string;
        publication_year?: number;
        authorships?: Array<{ author?: { display_name?: string } }>;
        primary_location?: { source?: { display_name?: string } };
        doi?: string;
      }>;
    };
    return (data.results ?? []).map((w) => ({
      provider: "openalex",
      sourceType: "article" as const,
      title: w.title || "Без названия",
      authors: (w.authorships ?? [])
        .map((a) => a.author?.display_name)
        .filter(Boolean) as string[],
      year: w.publication_year ?? null,
      publisher: w.primary_location?.source?.display_name ?? null,
      url: w.doi ? `https://doi.org/${w.doi.replace(/^https?:\/\/doi.org\//, "")}` : null,
      externalId: w.id ?? null,
    })).filter((s) => inYearRange(s.year, ctx.yearMin, ctx.yearMax));
  },
};

/** Crossref — DOI, приоритет русскоязычных по запросу */
export const crossrefRuProvider: SourceProvider = {
  id: "crossref-ru",
  async search(ctx) {
    const q = encodeURIComponent(`${ctx.topic} Россия`);
    const resp = await fetchRetry(
      `https://api.crossref.org/works?query=${q}&rows=${Math.min(ctx.limit, 20)}&filter=from-pub-date:${ctx.yearMin},until-pub-date:${ctx.yearMax}`,
      { headers: { Accept: "application/json" } },
      { timeoutMs: 30000, retries: 1 }
    );
    if (!resp.ok) return [];
    const data = (await resp.json()) as {
      message?: {
        items?: Array<{
          DOI?: string;
          title?: string[];
          author?: Array<{ given?: string; family?: string }>;
          published?: { "date-parts"?: number[][] };
          publisher?: string;
          type?: string;
          URL?: string;
        }>;
      };
    };
    return (data.message?.items ?? [])
      .map((item) => {
        const year = item.published?.["date-parts"]?.[0]?.[0] ?? null;
        const authors = (item.author ?? []).map((a) => [a.family, a.given].filter(Boolean).join(" "));
        const isBook = item.type === "book" || item.type === "monograph";
        const title = item.title?.[0] || "Без названия";
        return {
          provider: "crossref-ru",
          sourceType: (isBook ? "book" : "article") as "book" | "article",
          title,
          authors,
          year,
          publisher: item.publisher ?? null,
          url: item.URL ?? (item.DOI ? `https://doi.org/${item.DOI}` : null),
          externalId: item.DOI ?? null,
        };
      })
      .filter((s) => inYearRange(s.year, ctx.yearMin, ctx.yearMax))
      .filter((s) => /[\u0400-\u04FF]/.test(s.title) || /\.ru\b/i.test(s.url ?? ""));
  },
};

/** Crossref — DOI метаданные (fallback) */
export const crossrefProvider: SourceProvider = {
  id: "crossref",
  async search(ctx) {
    const q = encodeURIComponent(ctx.topic.slice(0, 150));
    const resp = await fetchRetry(
      `https://api.crossref.org/works?query=${q}&rows=${Math.min(ctx.limit, 20)}&filter=from-pub-date:${ctx.yearMin},until-pub-date:${ctx.yearMax}`,
      { headers: { Accept: "application/json" } },
      { timeoutMs: 30000, retries: 1 }
    );
    if (!resp.ok) return [];
    const data = (await resp.json()) as {
      message?: {
        items?: Array<{
          DOI?: string;
          title?: string[];
          author?: Array<{ given?: string; family?: string }>;
          published?: { "date-parts"?: number[][] };
          publisher?: string;
          type?: string;
        }>;
      };
    };
    return (data.message?.items ?? []).map((item) => {
      const year = item.published?.["date-parts"]?.[0]?.[0] ?? null;
      const authors = (item.author ?? []).map((a) =>
        [a.family, a.given].filter(Boolean).join(" ")
      );
      const isBook = item.type === "book" || item.type === "monograph";
      return {
        provider: "crossref",
        sourceType: (isBook ? "book" : "article") as "book" | "article",
        title: item.title?.[0] || "Без названия",
        authors,
        year,
        publisher: item.publisher ?? null,
        url: item.DOI ? `https://doi.org/${item.DOI}` : null,
        externalId: item.DOI ?? null,
      };
    }).filter((s) => inYearRange(s.year, ctx.yearMin, ctx.yearMax));
  },
};

/** CyberLeninka — открытый API поиска */
export const cyberleninkaProvider: SourceProvider = {
  id: "cyberleninka",
  async search(ctx) {
    const q = encodeURIComponent(ctx.topic.slice(0, 120));
    const resp = await fetchRetry(
      `https://cyberleninka.ru/api/search?q=${q}`,
      { headers: { Accept: "application/json" } },
      { timeoutMs: 25000, retries: 1 }
    );
    if (!resp.ok) return [];
    const data = (await resp.json()) as {
      articles?: Array<{
        name?: string;
        link?: string;
        year?: number;
        authors?: string[];
      }>;
    };
    return (data.articles ?? []).slice(0, ctx.limit).map((a) => ({
      provider: "cyberleninka",
      sourceType: "article" as const,
      title: a.name || "Статья CyberLeninka",
      authors: a.authors ?? [],
      year: a.year ?? null,
      url: a.link?.startsWith("http") ? a.link : a.link ? `https://cyberleninka.ru${a.link}` : null,
      externalId: a.link ?? null,
    }));
  },
};

function siteSearchProvider(id: string, site: string, sourceType: SourceCandidate["sourceType"]): SourceProvider {
  return {
    id,
    async search(ctx) {
      const q = encodeURIComponent(`${ctx.topic} site:${site}`);
      const resp = await fetchRetry(
        `https://api.openalex.org/works?search=${q}&per_page=${Math.min(ctx.limit, 10)}`,
        { headers: { Accept: "application/json" } },
        { timeoutMs: 25000, retries: 1 }
      );
      if (!resp.ok) return [];
      const data = (await resp.json()) as {
        results?: Array<{
          title?: string;
          publication_year?: number;
          authorships?: Array<{ author?: { display_name?: string } }>;
          id?: string;
          primary_location?: { landing_page_url?: string };
        }>;
      };
      return (data.results ?? []).map((w) => ({
        provider: id,
        sourceType,
        title: w.title || `Материал ${site}`,
        authors: (w.authorships ?? []).map((a) => a.author?.display_name).filter(Boolean) as string[],
        year: w.publication_year ?? null,
        url: w.primary_location?.landing_page_url ?? `https://${site}`,
        externalId: w.id ?? null,
      })).filter((s) =>
        s.sourceType === "website" || s.sourceType === "law"
          ? s.year == null || inYearRange(s.year, ctx.yearMin, ctx.yearMax)
          : inYearRange(s.year, ctx.yearMin, ctx.yearMax)
      );
    },
  };
}

export { siteSearchProvider };
export { providersForDomain } from "./domain-sites";

export const ALL_PROVIDERS: SourceProvider[] = [
  cyberleninkaProvider,
  openAlexRuProvider,
  crossrefRuProvider,
  openAlexProvider,
  crossrefProvider,
  siteSearchProvider("elibrary", "elibrary.ru", "article"),
  siteSearchProvider("urait", "urait.ru", "book"),
  siteSearchProvider("dissercat", "www.dissercat.com", "dissertation"),
  siteSearchProvider("audit-it", "www.audit-it.ru", "website"),
  siteSearchProvider("klerk", "www.klerk.ru", "website"),
  siteSearchProvider("cbr", "www.cbr.ru", "statistics"),
  siteSearchProvider("habr", "habr.com", "website"),
  siteSearchProvider("cnews", "www.cnews.ru", "website"),
  siteSearchProvider("tadviser", "www.tadviser.ru", "website"),
  siteSearchProvider("zakon", "www.zakon.ru", "law"),
  siteSearchProvider("kommersant", "www.kommersant.ru", "website"),
  siteSearchProvider("rg", "rg.ru", "website"),
  siteSearchProvider("psyjournals", "psyjournals.ru", "article"),
  siteSearchProvider("pravo", "pravo.gov.ru", "law"),
  siteSearchProvider("consultant", "www.consultant.ru", "law"),
  siteSearchProvider("rosstat", "rosstat.gov.ru", "statistics"),
  siteSearchProvider("rbc", "www.rbc.ru", "website"),
  siteSearchProvider("vedomosti", "www.vedomosti.ru", "website"),
  siteSearchProvider("garant", "www.garant.ru", "law"),
  siteSearchProvider("minfin", "minfin.gov.ru", "statistics"),
];
