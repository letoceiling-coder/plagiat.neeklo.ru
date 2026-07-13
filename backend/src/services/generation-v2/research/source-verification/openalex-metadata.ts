// @ts-nocheck
import { fetchRetry } from "../../../../utils/pool";

export interface OpenAlexWorkMeta {
  citedByCount: number | null;
  isRetracted: boolean;
  retractionSource: string | null;
  journalName: string | null;
  publisher: string | null;
  issn: string | null;
  language: string | null;
  countryCode: string | null;
}

function extractDoi(raw: string | null | undefined): string | null {
  if (!raw) return null;
  if (raw.startsWith("10.")) return raw.replace(/[/?#].*$/, "");
  const m = raw.match(/doi\.org\/(10\.\S+)/i);
  return m ? m[1].replace(/[/?#].*$/, "") : null;
}

function openAlexId(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const m = raw.match(/W\d{6,}/);
  return m ? m[0] : null;
}

export async function fetchOpenAlexMetadata(input: {
  url?: string | null;
  externalId?: string | null;
  doi?: string | null;
}): Promise<OpenAlexWorkMeta | null> {
  const doi = input.doi ?? extractDoi(input.externalId) ?? extractDoi(input.url);
  const oaId = openAlexId(input.externalId) ?? openAlexId(input.url);

  let apiUrl: string | null = null;
  if (oaId) apiUrl = `https://api.openalex.org/works/${oaId}`;
  else if (doi) apiUrl = `https://api.openalex.org/works/https://doi.org/${encodeURIComponent(doi)}`;

  if (!apiUrl) return null;

  try {
    const resp = await fetchRetry(apiUrl, { headers: { Accept: "application/json" } }, { timeoutMs: 15000, retries: 1 });
    if (!resp.ok) return null;
    const w = (await resp.json()) as {
      cited_by_count?: number;
      is_retracted?: boolean;
      primary_location?: {
        source?: { display_name?: string; issn_l?: string; country_code?: string };
        landing_page_url?: string;
      };
      host_venue?: { display_name?: string; publisher?: string; issn_l?: string };
      language?: string;
      biblio?: { volume?: string };
    };

    const source = w.primary_location?.source;
    const venue = w.host_venue;
    return {
      citedByCount: typeof w.cited_by_count === "number" ? w.cited_by_count : null,
      isRetracted: Boolean(w.is_retracted),
      retractionSource: w.is_retracted ? "openalex" : null,
      journalName: source?.display_name ?? venue?.display_name ?? null,
      publisher: venue?.publisher ?? null,
      issn: source?.issn_l ?? venue?.issn_l ?? null,
      language: w.language ?? null,
      countryCode: source?.country_code ?? null,
    };
  } catch {
    return null;
  }
}
