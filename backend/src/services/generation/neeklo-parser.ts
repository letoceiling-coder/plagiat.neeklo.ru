import { env } from "../../config/env";
import { fetchRetry } from "../../utils/pool";
import type { SourceCandidate } from "./types";

export interface ParsedPage {
  title?: string;
  text?: string;
  authors?: string[];
  year?: number;
  publisher?: string;
  metadata?: Record<string, unknown>;
}

const MIN_TEXT = 180;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function headers() {
  return {
    "Content-Type": "application/json",
    "X-Parser-Key": env.neekloParserKey,
    "x-api-key": env.neekloParserKey,
  };
}

function extractYear(v: unknown): number | undefined {
  if (typeof v === "number") return v;
  if (typeof v === "string") {
    const m = v.match(/\b(20\d{2})\b/);
    if (m) return Number(m[1]);
  }
  return undefined;
}

function pageToParsed(page: Record<string, unknown>): ParsedPage | null {
  if (page.ok === false) return null;
  const data = (page.data ?? {}) as Record<string, unknown>;
  const parts: string[] = [];

  for (const key of ["text", "content", "summary", "description", "body"]) {
    const v = data[key];
    if (typeof v === "string" && v.trim().length > 20) parts.push(v.trim());
  }

  if (Array.isArray(data.paragraphs)) {
    parts.push(...data.paragraphs.map(String).filter((p) => p.length > 30));
  }

  if (Array.isArray(data.sections)) {
    for (const s of data.sections) {
      if (typeof s === "object" && s && "text" in s) {
        const t = (s as { text?: string }).text;
        if (t && t.length > 30) parts.push(t);
      }
    }
  }

  const text = [...new Set(parts)].join("\n\n").slice(0, 8000);
  if (text.length < MIN_TEXT) return null;

  const title = str(page.title) || str(data.title) || str(data.name);
  const authors = arr(data.authors ?? data.author);

  return {
    title: title || undefined,
    text,
    authors: authors.length ? authors : undefined,
    year: extractYear(data.date ?? data.publishedAt ?? data.year ?? page.year),
    publisher: str(data.publisher ?? data.siteName) || undefined,
    metadata: { verifyMethod: "neeklo_parser", finalUrl: page.finalUrl ?? page.url },
  };
}

/** Парсинг страниц через api.neeklo.ru/parser/jobs (mode: urls) */
export async function parsePages(urls: string[]): Promise<Map<string, ParsedPage>> {
  const out = new Map<string, ParsedPage>();
  if (!env.neekloParserKey || !urls.length) return out;

  const unique = [...new Set(urls.filter(Boolean))].slice(0, 10);
  const batchSize = 5;

  for (let i = 0; i < unique.length; i += batchSize) {
    const batch = unique.slice(i, i + batchSize);
    const batchResult = await parseBatch(batch);
    for (const [url, page] of batchResult) out.set(url, page);
  }

  return out;
}

export async function parsePage(url: string): Promise<ParsedPage | null> {
  const m = await parsePages([url]);
  return m.get(url) ?? null;
}

export async function researchSourcesViaNeeklo(topic: string, limit = 8): Promise<SourceCandidate[]> {
  if (!env.neekloParserKey) return [];

  const query = [
    `Найди реальные источники для ВКР по теме: ${topic}.`,
    "Верни только JSON массив объектов с полями title, url, year, publisher, excerpt.",
    "Нужны проверяемые страницы: сайт компании, карточки организаций, финансовые и отраслевые материалы, e-commerce, CRM, retail, маркетинг взаимоотношений.",
    "Не выдумывай URL. Если точных источников по компании нет, добавь только общие релевантные источники по теме с реальными ссылками.",
  ].join(" ");

  try {
    const created = await createJob({ mode: "research", query, limit });
    if (!created.jobId) return [];

    const job = await waitJob(created.jobId, 70_000);
    const answer = readResearchAnswer(job);
    const items = extractResearchItems(answer);

    return items.slice(0, limit).map((item) => ({
      provider: "neeklo-research",
      sourceType: "website" as const,
      title: item.title,
      authors: [],
      year: item.year,
      publisher: item.publisher,
      url: item.url,
      externalId: item.url,
      metadata: {
        excerpt: item.excerpt,
        source: "api.neeklo.ru/parser research",
        jobId: created.jobId,
      },
    }));
  } catch {
    return [];
  }
}

async function parseBatch(urls: string[]): Promise<Map<string, ParsedPage>> {
  const out = new Map<string, ParsedPage>();
  try {
    const created = await createJob({ mode: "urls", urls, includeDesign: false });
    if (!created.jobId) return out;

    const job = await waitJob(created.jobId, 100_000);
    for (const page of job.result?.pages ?? []) {
      const parsed = pageToParsed(page);
      const key = str(page.url) || str(page.finalUrl);
      if (parsed && key) out.set(key, parsed);
    }
  } catch {
    /* fallback в source-verifier */
  }
  return out;
}

async function createJob(body: Record<string, unknown>): Promise<{ jobId?: string; success?: boolean }> {
  const resp = await fetchRetry(
    `${env.neekloParserUrl}/jobs`,
    {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(body),
    },
    { timeoutMs: 30000, retries: 1 }
  );
  if (!resp.ok) return {};
  return (await resp.json()) as { jobId?: string; success?: boolean };
}

async function waitJob(
  jobId: string,
  budgetMs: number
): Promise<{ status?: string; result?: { pages?: Array<Record<string, unknown>>; answer?: string } }> {
  const started = Date.now();
  let attempt = 0;
  while (Date.now() - started < budgetMs) {
    await sleep(attempt++ < 3 ? 1500 : 5000);
    const poll = await fetchRetry(
      `${env.neekloParserUrl}/jobs/${jobId}`,
      { headers: headers() },
      { timeoutMs: 20000, retries: 1 }
    );
    if (!poll.ok) continue;

    const data = (await poll.json()) as {
      job?: {
        status?: string;
        result?: { pages?: Array<Record<string, unknown>>; answer?: string };
      };
    };
    const job = data.job ?? {};
    if (job.status === "failed" || job.status === "error") return job;
    if (job.status === "completed" || job.status === "done") return job;
  }
  return {};
}

function readResearchAnswer(job: { result?: { answer?: string } }): string {
  return str(job.result?.answer);
}

type ResearchItem = {
  title: string;
  url: string;
  year: number | null;
  publisher: string | null;
  excerpt: string;
};

function extractResearchItems(answer: string): ResearchItem[] {
  const candidates = [answer, ...[...answer.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)].map((m) => m[1])];
  for (const raw of candidates) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed);
      const arr = Array.isArray(parsed) ? parsed : findArray(parsed);
      if (!arr) continue;
      const items = arr.map(toResearchItem).filter((x): x is ResearchItem => Boolean(x));
      if (items.length) return items;
    } catch {
      /* try next block */
    }
  }
  return [];
}

function findArray(value: unknown): unknown[] | null {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== "object") return null;
  for (const nested of Object.values(value as Record<string, unknown>)) {
    const found = findArray(nested);
    if (found) return found;
  }
  return null;
}

function toResearchItem(value: unknown): ResearchItem | null {
  if (!value || typeof value !== "object") return null;
  const obj = value as Record<string, unknown>;
  const title = str(obj.title ?? obj.name);
  const url = str(obj.url ?? obj.link);
  const excerpt = str(obj.excerpt ?? obj.description ?? obj.summary ?? obj.content);
  if (!title || !/^https?:\/\//i.test(url)) return null;
  return {
    title,
    url,
    year: extractYear(obj.year ?? obj.date) ?? null,
    publisher: str(obj.publisher ?? obj.source ?? obj.site) || null,
    excerpt: excerpt || title,
  };
}

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

function arr(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(String).filter(Boolean);
  if (typeof v === "string" && v) return [v];
  return [];
}

export async function verifyUrl(url: string): Promise<boolean> {
  try {
    const resp = await fetchRetry(
      url,
      { method: "GET", redirect: "follow" },
      { timeoutMs: 15000, retries: 0 }
    );
    return resp.ok || resp.status === 403;
  } catch {
    return false;
  }
}
