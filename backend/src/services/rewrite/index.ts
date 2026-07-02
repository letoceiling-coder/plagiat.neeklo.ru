import { env } from "../../config/env";
import { logger } from "../../lib/logger";
import { getSetting } from "../settings.service";
import { mapLimit, fetchRetry } from "../../utils/pool";
import type { ProcessMode } from "@prisma/client";
import type { DocBlock } from "../extract";

export type PassMode = "uniqueness" | "deai";

export type RewriteTechnique =
  | "synonymize"
  | "restructure"
  | "humanize"
  | "mixed";

export interface BlockRewrite {
  index: number;
  before: string;
  after: string;
  technique: RewriteTechnique;
  mode: PassMode;
  changed: boolean;
}

export interface RewriteResult {
  blocks: DocBlock[];
  details: BlockRewrite[];
}

export type ProgressCb = (fraction: number) => void;

const SENTINEL = "\n@@PARA@@\n";
const REWRITE_CONCURRENCY = 4;

/** Блок подлежит рерайту? */
function isRewritable(b: DocBlock): boolean {
  return (b.type === "paragraph" || b.type === "list_item") && !b.protectedBlock;
}

type UsageCb = (
  model: string,
  usage: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
) => void | Promise<void>;

async function callOpenRouter(
  prompt: string,
  content: string,
  onUsage?: UsageCb
): Promise<string> {
  const apiKey = (await getSetting("openrouter_api_key")) || env.openrouterApiKey;
  const model = (await getSetting("openrouter_model")) || env.openrouterModel;
  if (!apiKey) throw new Error("Не задан OPENROUTER_API_KEY");

  const resp = await fetchRetry(
    `${env.openrouterBaseUrl}/chat/completions`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": env.publicBaseUrl,
        "X-Title": "Antiplagiat Rewrite Service",
      },
      body: JSON.stringify({
        model,
        temperature: 0.8,
        messages: [
          { role: "system", content: prompt },
          { role: "user", content },
        ],
      }),
    },
    { timeoutMs: 90000, retries: 2, backoffMs: 2000 }
  );

  if (!resp.ok) {
    const t = await resp.text();
    throw new Error(`OpenRouter ${resp.status}: ${t.slice(0, 300)}`);
  }
  const data = (await resp.json()) as {
    choices?: { message?: { content?: string } }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
  };
  const out = data.choices?.[0]?.message?.content?.trim();
  if (!out) throw new Error("Пустой ответ от модели");
  if (onUsage && data.usage) await onUsage(model, data.usage);
  return out;
}

/* Mock-рерайт удалён — только OpenRouter. */

function pickTechnique(mode: PassMode): RewriteTechnique {
  return mode === "deai" ? "humanize" : "restructure";
}

/* Группирует индексы переписываемых блоков в чанки до ~2500 символов. */
function chunkRewritable(blocks: DocBlock[], target = 2500, max = 3000): number[][] {
  const chunks: number[][] = [];
  let cur: number[] = [];
  let len = 0;
  blocks.forEach((b, i) => {
    if (!isRewritable(b)) return;
    if (cur.length && len + b.text.length > max) {
      chunks.push(cur);
      cur = [];
      len = 0;
    }
    cur.push(i);
    len += b.text.length;
    if (len >= target) {
      chunks.push(cur);
      cur = [];
      len = 0;
    }
  });
  if (cur.length) chunks.push(cur);
  return chunks;
}

async function rewriteChunk(
  originals: string[],
  prompt: string,
  onUsage?: UsageCb
): Promise<string[]> {
  const apiKey = (await getSetting("openrouter_api_key")) || env.openrouterApiKey;
  if (!apiKey) {
    throw new Error("Не задан OPENROUTER_API_KEY — рерайт недоступен");
  }
  try {
    const joined = originals.join(SENTINEL);
    const sys = `${prompt}\n\nВАЖНО: текст состоит из нескольких абзацев, разделённых маркером ${SENTINEL.trim()}. Верни столько же абзацев в том же порядке, разделяя их тем же маркером ${SENTINEL.trim()}. Не объединяй и не дроби абзацы.`;
    const res = await callOpenRouter(sys, joined, onUsage);
    let rewritten = res.split(/@@PARA@@/).map((s) => s.trim());
    if (rewritten.length !== originals.length) {
      rewritten = [];
      for (const o of originals) rewritten.push(await callOpenRouter(prompt, o, onUsage));
    }
    return rewritten;
  } catch (e) {
    logger.error("Ошибка рерайта через OpenRouter", e);
    throw e instanceof Error ? e : new Error(String(e));
  }
}

export interface RewriteOpts {
  onProgress?: ProgressCb;
  onUsage?: UsageCb;
}

async function rewriteSinglePass(
  blocks: DocBlock[],
  mode: PassMode,
  opts?: RewriteOpts
): Promise<{ blocks: DocBlock[]; details: BlockRewrite[] }> {
  const onProgress = opts?.onProgress;
  const onUsage = opts?.onUsage;
  const provider = (await getSetting("ai_provider")) || env.aiProvider;
  if (provider !== "real") {
    logger.warn("[rewrite] ai_provider не real — всё равно используем OpenRouter");
  }
  const prompt = await getSetting(mode === "deai" ? "prompt_deai" : "prompt_uniqueness");

  const out: DocBlock[] = blocks.map((b) => ({ ...b }));
  const details: BlockRewrite[] = [];
  const chunks = chunkRewritable(blocks);

  let completed = 0;
  const chunkResults = await mapLimit(chunks, REWRITE_CONCURRENCY, async (idxs) => {
    const originals = idxs.map((i) => blocks[i].text);
    const rewritten = await rewriteChunk(originals, prompt, onUsage);
    completed++;
    onProgress?.(completed / Math.max(1, chunks.length));
    return { idxs, originals, rewritten };
  });

  for (const { idxs, originals, rewritten } of chunkResults) {
    idxs.forEach((blockIndex, k) => {
      const after = rewritten[k] ?? originals[k];
      out[blockIndex] = { ...blocks[blockIndex], text: after };
      details.push({
        index: blockIndex,
        before: originals[k],
        after,
        technique: pickTechnique(mode),
        mode,
        changed: after.trim() !== originals[k].trim(),
      });
    });
  }

  return { blocks: out, details };
}

/* Рерайт по выбранному режиму. full = uniqueness + deai последовательно. */
export async function rewriteDocument(
  blocks: DocBlock[],
  mode: ProcessMode,
  onProgress?: ProgressCb,
  opts?: Omit<RewriteOpts, "onProgress">
): Promise<RewriteResult> {
  const ro: RewriteOpts = { onProgress, onUsage: opts?.onUsage };
  if (mode === "uniqueness") {
    return rewriteSinglePass(blocks, "uniqueness", ro);
  }
  if (mode === "deai") {
    return rewriteSinglePass(blocks, "deai", ro);
  }
  const pass1 = await rewriteSinglePass(blocks, "uniqueness", {
    onProgress: (f) => onProgress?.(f * 0.5),
    onUsage: opts?.onUsage,
  });
  const pass2 = await rewriteSinglePass(pass1.blocks, "deai", {
    onProgress: (f) => onProgress?.(0.5 + f * 0.5),
    onUsage: opts?.onUsage,
  });
  return { blocks: pass2.blocks, details: [...pass1.details, ...pass2.details] };
}

/* Дополнительный проход повышения уникальности (для итеративного достижения порога). */
export async function rewriteUniquenessPass(
  blocks: DocBlock[],
  onProgress?: ProgressCb,
  opts?: Omit<RewriteOpts, "onProgress">
): Promise<RewriteResult> {
  return rewriteSinglePass(blocks, "uniqueness", { onProgress, onUsage: opts?.onUsage });
}
