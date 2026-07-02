import { fetchRetry } from "../../utils/pool";
import { parsePage, type ParsedPage } from "./neeklo-parser";

const UA =
  "Mozilla/5.0 (compatible; VKR-Gen/1.0; +https://plagiat.neeklo.ru) AppleWebKit/537.36";

/** URL отвечает (GET, редиректы) */
export async function verifyUrl(url: string): Promise<boolean> {
  try {
    const resp = await fetchRetry(
      url,
      { method: "GET", headers: { "User-Agent": UA }, redirect: "follow" },
      { timeoutMs: 20000, retries: 1 }
    );
    return resp.ok || resp.status === 403;
  } catch {
    return false;
  }
}

function stripTags(s: string): string {
  return s
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function extractDoi(c: { url?: string | null; externalId?: string | null }): string | null {
  if (c.externalId?.startsWith("10.")) return c.externalId;
  const u = c.url ?? "";
  const m = u.match(/doi\.org\/(10\.\S+)/i);
  return m ? m[1].replace(/[/?#].*$/, "") : null;
}

function openAlexId(c: { url?: string | null; externalId?: string | null }): string | null {
  const raw = c.externalId ?? c.url ?? "";
  const m = raw.match(/W\d{6,}/);
  return m ? m[0] : null;
}

async function fetchCrossrefWork(doi: string): Promise<ParsedPage | null> {
  try {
    const resp = await fetchRetry(
      `https://api.crossref.org/works/${encodeURIComponent(doi)}`,
      { headers: { Accept: "application/json" } },
      { timeoutMs: 20000, retries: 1 }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      message?: {
        title?: string[];
        author?: Array<{ given?: string; family?: string }>;
        abstract?: string;
        published?: { "date-parts"?: number[][] };
        publisher?: string;
        DOI?: string;
      };
    };
    const m = data.message;
    if (!m) return null;
    const abstract = m.abstract ? stripTags(m.abstract) : "";
    if (abstract.length < 120) return null;
    return {
      title: m.title?.[0],
      text: abstract,
      authors: (m.author ?? []).map((a) => [a.family, a.given].filter(Boolean).join(" ")),
      year: m.published?.["date-parts"]?.[0]?.[0],
      publisher: m.publisher,
      metadata: { verifyMethod: "crossref_api", doi: m.DOI ?? doi },
    };
  } catch {
    return null;
  }
}

async function fetchOpenAlexWork(id: string): Promise<ParsedPage | null> {
  try {
    const resp = await fetchRetry(
      `https://api.openalex.org/works/${id}`,
      { headers: { Accept: "application/json" } },
      { timeoutMs: 20000, retries: 1 }
    );
    if (!resp.ok) return null;
    const w = (await resp.json()) as {
      title?: string;
      abstract_inverted_index?: Record<string, number[]>;
      authorships?: Array<{ author?: { display_name?: string } }>;
      publication_year?: number;
      primary_location?: { source?: { display_name?: string } };
      doi?: string;
    };
    let text = "";
    if (w.abstract_inverted_index) {
      const words: Array<[string, number]> = [];
      for (const [word, positions] of Object.entries(w.abstract_inverted_index)) {
        for (const p of positions) words.push([word, p]);
      }
      words.sort((a, b) => a[1] - b[1]);
      text = words.map((x) => x[0]).join(" ");
    }
    if (text.length < 120) return null;
    return {
      title: w.title,
      text,
      authors: (w.authorships ?? [])
        .map((a) => a.author?.display_name)
        .filter(Boolean) as string[],
      year: w.publication_year,
      publisher: w.primary_location?.source?.display_name,
      metadata: { verifyMethod: "openalex_api", doi: w.doi },
    };
  } catch {
    return null;
  }
}

async function fetchHtmlExcerpt(url: string): Promise<ParsedPage | null> {
  try {
    const resp = await fetchRetry(
      url,
      { headers: { "User-Agent": UA, Accept: "text/html" }, redirect: "follow" },
      { timeoutMs: 25000, retries: 1 }
    );
    if (!resp.ok) return null;
    const html = await resp.text();
    const titleM = html.match(/<title[^>]*>([^<]{5,200})<\/title>/i);
    const title = titleM ? stripTags(titleM[1]) : undefined;

    const blocks: string[] = [];
    const metaDesc = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i);
    if (metaDesc) blocks.push(stripTags(metaDesc[1]));

    const ogDesc = html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i);
    if (ogDesc) blocks.push(stripTags(ogDesc[1]));

    const article = html.match(/<article[\s\S]{0,50000}?<\/article>/i)?.[0];
    if (article) blocks.push(stripTags(article));

    const paragraphs = [...html.matchAll(/<p[^>]*>([\s\S]{40,2000}?)<\/p>/gi)]
      .map((m) => stripTags(m[1]))
      .filter((t) => t.length > 60);
    blocks.push(...paragraphs.slice(0, 8));

    const text = [...new Set(blocks)].join("\n\n").slice(0, 8000);
    if (text.length < 180) return null;

    return { title, text, metadata: { verifyMethod: "html_fetch" } };
  } catch {
    return null;
  }
}

/** Верификация только по реальным данным: Crossref, OpenAlex, HTML страницы */
export async function verifyRealSource(c: {
  title: string;
  url?: string | null;
  externalId?: string | null;
}): Promise<(ParsedPage & { verifyMethod: string; url: string }) | null> {
  const doi = extractDoi(c);
  if (doi) {
    const cr = await fetchCrossrefWork(doi);
    if (cr?.text) {
      return {
        ...cr,
        url: `https://doi.org/${doi}`,
        verifyMethod: "crossref_api",
      };
    }
  }

  const oaId = openAlexId(c);
  if (oaId) {
    const oa = await fetchOpenAlexWork(oaId);
    if (oa?.text) {
      return {
        ...oa,
        url: c.url ?? `https://openalex.org/${oaId}`,
        verifyMethod: "openalex_api",
      };
    }
  }

  const urls = [c.url, doi ? `https://doi.org/${doi}` : null].filter((u): u is string => Boolean(u));
  for (const url of urls) {
    if (!(await verifyUrl(url))) continue;

    const neeklo = await parsePage(url);
    if (neeklo?.text && neeklo.text.length >= 180) {
      return { ...neeklo, url, verifyMethod: "neeklo_parser" };
    }

    const html = await fetchHtmlExcerpt(url);
    if (html?.text) {
      return { ...html, url, verifyMethod: "html_fetch" };
    }
  }

  return null;
}

export function titleMatches(expected: string, actual: string): boolean {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
  const a = norm(expected);
  const b = norm(actual || expected);
  if (!a) return false;
  if (!b || b.length < 5) return true;
  if (a.includes(b.slice(0, Math.min(40, b.length))) || b.includes(a.slice(0, Math.min(40, a.length)))) {
    return true;
  }
  const aw = new Set(a.split(" ").filter((w) => w.length > 4));
  let hits = 0;
  for (const w of b.split(" ").filter((w) => w.length > 4)) {
    if (aw.has(w)) hits++;
  }
  return hits >= 2;
}
