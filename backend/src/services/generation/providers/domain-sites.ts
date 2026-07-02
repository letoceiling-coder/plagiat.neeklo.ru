import type { SourceProvider } from "./index";
import { siteSearchProvider } from "./index";
import type { SourceCandidate } from "../types";

/** Сайты по домену темы ВКР */
export const DOMAIN_SITES: Record<
  string,
  Array<{ id: string; site: string; type: SourceCandidate["sourceType"] }>
> = {
  management: [
    { id: "audit-it", site: "www.audit-it.ru", type: "website" },
    { id: "klerk", site: "www.klerk.ru", type: "website" },
    { id: "dissercat", site: "www.dissercat.com", type: "dissertation" },
    { id: "iprbookshop", site: "www.iprbookshop.ru", type: "book" },
    { id: "economy-lib", site: "www.economy-lib.ru", type: "article" },
    { id: "rbc", site: "www.rbc.ru", type: "website" },
    { id: "vedomosti", site: "www.vedomosti.ru", type: "website" },
    { id: "kommersant", site: "www.kommersant.ru", type: "website" },
    { id: "urait", site: "urait.ru", type: "book" },
    { id: "elibrary", site: "elibrary.ru", type: "article" },
  ],
  economics: [
    { id: "audit-it", site: "www.audit-it.ru", type: "website" },
    { id: "cbr", site: "www.cbr.ru", type: "statistics" },
    { id: "minfin", site: "minfin.gov.ru", type: "statistics" },
    { id: "rosstat", site: "rosstat.gov.ru", type: "statistics" },
    { id: "rbc", site: "www.rbc.ru", type: "website" },
    { id: "vedomosti", site: "www.vedomosti.ru", type: "website" },
  ],
  law: [
    { id: "pravo", site: "pravo.gov.ru", type: "law" },
    { id: "consultant", site: "www.consultant.ru", type: "law" },
    { id: "garant", site: "www.garant.ru", type: "law" },
    { id: "zakon", site: "www.zakon.ru", type: "law" },
    { id: "rg", site: "rg.ru", type: "website" },
  ],
  it: [
    { id: "audit-it", site: "www.audit-it.ru", type: "website" },
    { id: "habr", site: "habr.com", type: "website" },
    { id: "cnews", site: "www.cnews.ru", type: "website" },
    { id: "tadviser", site: "www.tadviser.ru", type: "website" },
    { id: "elibrary", site: "elibrary.ru", type: "article" },
  ],
  pedagogy: [
    { id: "cyberleninka", site: "cyberleninka.ru", type: "article" },
    { id: "elibrary", site: "elibrary.ru", type: "article" },
    { id: "psyjournals", site: "psyjournals.ru", type: "article" },
    { id: "urait", site: "urait.ru", type: "book" },
  ],
  general: [
    { id: "audit-it", site: "www.audit-it.ru", type: "website" },
    { id: "cyberleninka", site: "cyberleninka.ru", type: "article" },
    { id: "rbc", site: "www.rbc.ru", type: "website" },
    { id: "elibrary", site: "elibrary.ru", type: "article" },
    { id: "urait", site: "urait.ru", type: "book" },
  ],
};

const siteProviderCache = new Map<string, SourceProvider>();

export function providersForDomain(domain: string): SourceProvider[] {
  const sites = DOMAIN_SITES[domain] ?? DOMAIN_SITES.general;
  return sites.map((s) => {
    const key = `${s.id}:${s.site}`;
    if (!siteProviderCache.has(key)) {
      siteProviderCache.set(key, siteSearchProvider(s.id, s.site, s.type));
    }
    return siteProviderCache.get(key)!;
  });
}
