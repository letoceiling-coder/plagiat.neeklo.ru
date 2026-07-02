import { env } from "../../config/env";
import { fetchRetry } from "../../utils/pool";
import { recordGenUsage } from "./usage-tracker";

export type LlmRole = "system" | "user" | "assistant";

export interface LlmMessage {
  role: LlmRole;
  content: string;
}

export type LlmPurpose =
  | "classify"
  | "plan"
  | "write"
  | "audit"
  | "rewrite"
  | "other";

export async function chatCompletion(
  model: string,
  messages: LlmMessage[],
  opts: {
    temperature?: number;
    maxTokens?: number;
    json?: boolean;
    projectId?: string;
    purpose?: LlmPurpose;
  } = {}
): Promise<string> {
  if (env.genMockMode || env.aiProvider === "mock" || !env.openrouterApiKey) {
    return mockResponse(messages, opts.json);
  }

  const body: Record<string, unknown> = {
    model,
    temperature: opts.temperature ?? 0.7,
    max_tokens: opts.maxTokens ?? 4096,
    messages,
  };
  if (opts.json) body.response_format = { type: "json_object" };

  const resp = await fetchRetry(
    `${env.openrouterBaseUrl}/chat/completions`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.openrouterApiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": env.publicBaseUrl,
        "X-Title": "VKR Generation",
      },
      body: JSON.stringify(body),
    },
    { timeoutMs: 120000, retries: 2 }
  );

  if (!resp.ok) {
    const err = await resp.text();
    throw new Error(`LLM ${model}: ${resp.status} ${err.slice(0, 300)}`);
  }

  const data = (await resp.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
  };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error("LLM вернул пустой ответ");

  if (opts.projectId && data.usage) {
    await recordGenUsage(opts.projectId, model, opts.purpose ?? "other", data.usage);
  }

  return content;
}

export async function classifyDomain(topic: string, projectId?: string): Promise<string> {
  if (
    /\u0438\u0441\u043a\u0443\u0441\u0441\u0442\u0432\u0435\u043d|\bИИ\b|ai|legaltech|machine learning|ml\b/i.test(topic) &&
    /\u044e\u0440\u0438\u0434|\u043f\u0440\u0430\u0432|\u0434\u043e\u0433\u043e\u0432\u043e\u0440|\u0438\u0441\u043a|\u043f\u0440\u0435\u0442\u0435\u043d\u0437|\u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442|\u044d\u0434\u043e/i.test(topic)
  ) {
    return "legaltech";
  }
  if (/\u043a\u043e\u043d\u043a\u0443\u0440\u0435\u043d|\u043d\u0435\u0434\u043e\u0431\u0440\u043e\u0441\u043e\u0432\u0435\u0441\u0442|\u0430\u043d\u0442\u0438\u043c\u043e\u043d\u043e\u043f\u043e\u043b|\u0444\u0430\u0441\b|\u0437\u0430\u0449\u0438\u0442\u0435?\s+\u043a\u043e\u043d\u043a\u0443\u0440/i.test(topic)) {
    return "law";
  }

  const raw = await chatCompletion(
    env.genModelClassify,
    [
      {
        role: "system",
        content:
          'Классифицируй тему ВКР. Ответь JSON: {"domain":"law|economics|management|pedagogy|it|legaltech|general"}',
      },
      { role: "user", content: topic },
    ],
    { temperature: 0.1, maxTokens: 64, json: true, projectId, purpose: "classify" }
  );
  try {
    const p = JSON.parse(raw) as { domain?: string };
    return p.domain || "general";
  } catch {
    return "general";
  }
}

function mockResponse(messages: LlmMessage[], json?: boolean): string {
  const last = messages[messages.length - 1]?.content ?? "";
  if (json && last.includes("domain")) return JSON.stringify({ domain: "general" });
  if (json && last.includes("структур")) {
    return JSON.stringify({
      introduction: { title: "Введение", targetPages: 3 },
      chapters: [
        {
          number: 1,
          title: "Глава 1. Теоретические основы",
          targetPages: 25,
          sections: [
            { number: "1.1", title: "Понятие и сущность", targetPages: 8 },
            { number: "1.2", title: "Нормативная база", targetPages: 8 },
            { number: "1.3", title: "Методика анализа", targetPages: 8 },
          ],
          summaryTitle: "Выводы по главе 1",
        },
      ],
      conclusion: { title: "Заключение", targetPages: 3 },
      bibliography: { title: "Список использованных источников", minSources: 40 },
      appendices: [],
    });
  }
  return `Демо-текст раздела по теме. ${last.slice(0, 120)}. `.repeat(40);
}
