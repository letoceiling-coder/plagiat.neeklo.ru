import { env } from "../../config/env";
import { getSetting } from "../settings.service";
import { fetchRetry } from "../../utils/pool";
import { logger } from "../../lib/logger";
import { stripBibliography } from "./originality-analyzer";
import type { ApFragment, FragmentType } from "./types";

export interface OpenRouterCheckResult {
  originality: number;
  matches: number;
  citations: number;
  aiScore: number;
  aiVerdict: "low" | "medium" | "high";
  fragments: ApFragment[];
  summary: string;
}

const SYSTEM = `Ты — эксперт сервиса проверки академических работ plagiat.neeklo.ru.
Проанализируй фрагмент текста и верни ТОЛЬКО JSON (без markdown):
{
  "originality": число 0-100 (доля оригинального текста),
  "matches": число 0-100 (шаблоны, клише, типовые обороты ВКР),
  "citations": число 0-100 (оформленные цитаты и ссылки),
  "aiScore": число 0-100 (вероятность генерации нейросетью),
  "aiVerdict": "low"|"medium"|"high",
  "summary": "краткий вывод 1-2 предложения",
  "fragments": [
    {"text":"фрагмент до 300 символов","type":"match|citation|ai","reason":"почему","percent":0.5-4}
  ]
}
Оценивай реальный текст. fragments — до 8 самых проблемных мест.`;

function sampleForAnalysis(text: string, maxChars = 14000): string {
  const body = stripBibliography(text).replace(/\s+/g, " ").trim();
  if (body.length <= maxChars) return body;
  const head = body.slice(0, Math.floor(maxChars * 0.55));
  const midStart = Math.floor(body.length * 0.35);
  const mid = body.slice(midStart, midStart + Math.floor(maxChars * 0.25));
  const tail = body.slice(-Math.floor(maxChars * 0.2));
  return [head, mid, tail].filter(Boolean).join("\n\n[…]\n\n");
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function parseJson(raw: string): Record<string, unknown> | null {
  const candidates = [raw, ...[...raw.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)].map((m) => m[1])];
  for (const c of candidates) {
    try {
      return JSON.parse(c.trim()) as Record<string, unknown>;
    } catch {
      /* next */
    }
  }
  return null;
}

function toFragments(value: unknown): ApFragment[] {
  if (!Array.isArray(value)) return [];
  const out: ApFragment[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const text = typeof o.text === "string" ? o.text.trim() : "";
    const type = o.type as FragmentType;
    const reason = typeof o.reason === "string" ? o.reason : "Отмечено моделью OpenRouter";
    const percent = typeof o.percent === "number" ? o.percent : 1;
    if (!text || text.length < 20) continue;
    if (type !== "match" && type !== "citation" && type !== "ai") continue;
    out.push({
      text: text.slice(0, 400),
      type,
      reason,
      percent: clamp(percent, 0.1, 10),
      sourceName: type === "match" ? "Анализ OpenRouter" : undefined,
    });
  }
  return out.slice(0, 10);
}

/** Анализ текста через OpenRouter (основной слой проверки). */
export async function analyzeWithOpenRouter(text: string): Promise<OpenRouterCheckResult | null> {
  const apiKey = (await getSetting("openrouter_api_key")) || env.openrouterApiKey;
  if (!apiKey) return null;

  const model = (await getSetting("openrouter_model")) || env.openrouterModel;
  const sample = sampleForAnalysis(text);

  try {
    const resp = await fetchRetry(
      `${env.openrouterBaseUrl}/chat/completions`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": env.publicBaseUrl,
          "X-Title": "plagiat.neeklo.ru Check",
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: SYSTEM },
            { role: "user", content: sample },
          ],
        }),
      },
      { timeoutMs: 120000, retries: 1, backoffMs: 2000 }
    );

    if (!resp.ok) {
      logger.warn(`[check] OpenRouter ${resp.status}: ${(await resp.text()).slice(0, 200)}`);
      return null;
    }

    const data = (await resp.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const raw = data.choices?.[0]?.message?.content?.trim();
    if (!raw) return null;

    const parsed = parseJson(raw);
    if (!parsed) return null;

    const aiVerdict =
      parsed.aiVerdict === "high" || parsed.aiVerdict === "medium" || parsed.aiVerdict === "low"
        ? parsed.aiVerdict
        : "medium";

    return {
      originality: clamp(Number(parsed.originality) || 0, 0, 100),
      matches: clamp(Number(parsed.matches) || 0, 0, 100),
      citations: clamp(Number(parsed.citations) || 0, 0, 100),
      aiScore: clamp(Number(parsed.aiScore) || 0, 0, 100),
      aiVerdict,
      fragments: toFragments(parsed.fragments),
      summary: typeof parsed.summary === "string" ? parsed.summary : "",
    };
  } catch (e) {
    logger.warn(`[check] OpenRouter analysis failed: ${e instanceof Error ? e.message : e}`);
    return null;
  }
}

export const SERVICE_LABEL = "plagiat.neeklo.ru — собственный антиплагиат (OpenRouter + эвристики)";
