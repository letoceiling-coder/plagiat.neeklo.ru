import prisma from "../../lib/prisma";

export interface GenUsageEntry {
  model: string;
  purpose: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  costUsd: number;
  at: string;
}

export interface GenUsageSummary {
  totalCostUsd: number;
  totalTokens: number;
  calls: GenUsageEntry[];
  models: string[];
  byModel: Record<string, { calls: number; tokens: number; costUsd: number }>;
  byPurpose: Record<string, { calls: number; tokens: number; costUsd: number }>;
}

/** USD за 1M токенов (input / output) — OpenRouter, июнь 2026 */
const MODEL_PRICING: Record<string, { in: number; out: number }> = {
  "google/gemini-2.5-flash": { in: 0.3, out: 2.5 },
  "google/gemini-2.0-flash-001": { in: 0.1, out: 0.4 },
  "deepseek/deepseek-chat": { in: 0.14, out: 0.28 },
  "deepseek/deepseek-chat-v3-0324": { in: 0.14, out: 0.28 },
};

function estimateCost(model: string, promptTokens: number, completionTokens: number): number {
  const key = Object.keys(MODEL_PRICING).find((k) => model.includes(k.split("/")[1] ?? k)) ?? model;
  const p = MODEL_PRICING[model] ?? MODEL_PRICING[key] ?? { in: 0.2, out: 0.6 };
  return (promptTokens * p.in + completionTokens * p.out) / 1_000_000;
}

export function calcUsageCost(
  model: string,
  usage: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
): { promptTokens: number; completionTokens: number; totalTokens: number; costUsd: number } {
  const promptTokens = usage.prompt_tokens ?? 0;
  const completionTokens = usage.completion_tokens ?? 0;
  const totalTokens = usage.total_tokens ?? promptTokens + completionTokens;
  const costUsd = Math.round(estimateCost(model, promptTokens, completionTokens) * 1e6) / 1e6;
  return { promptTokens, completionTokens, totalTokens, costUsd };
}

export async function recordGenUsage(
  projectId: string,
  model: string,
  purpose: string,
  usage: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
) {
  const { promptTokens, completionTokens, totalTokens, costUsd } = calcUsageCost(model, usage);
  const entry: GenUsageEntry = {
    model,
    purpose,
    promptTokens,
    completionTokens,
    totalTokens,
    costUsd,
    at: new Date().toISOString(),
  };

  const project = await prisma.generationProject.findUnique({
    where: { id: projectId },
    select: { metadata: true },
  });
  if (!project) return entry;
  const meta = (project.metadata as Record<string, unknown> | null) ?? {};
  const prev = (meta.usage as GenUsageSummary | undefined) ?? {
    totalCostUsd: 0,
    totalTokens: 0,
    calls: [],
    models: [],
    byModel: {},
    byPurpose: {},
  };

  prev.calls.push(entry);
  prev.totalCostUsd = Math.round((prev.totalCostUsd + costUsd) * 1e6) / 1e6;
  prev.totalTokens += totalTokens;
  if (!prev.models.includes(model)) prev.models.push(model);

  prev.byModel[model] ??= { calls: 0, tokens: 0, costUsd: 0 };
  prev.byModel[model].calls++;
  prev.byModel[model].tokens += totalTokens;
  prev.byModel[model].costUsd = Math.round((prev.byModel[model].costUsd + costUsd) * 1e6) / 1e6;

  prev.byPurpose[purpose] ??= { calls: 0, tokens: 0, costUsd: 0 };
  prev.byPurpose[purpose].calls++;
  prev.byPurpose[purpose].tokens += totalTokens;
  prev.byPurpose[purpose].costUsd =
    Math.round((prev.byPurpose[purpose].costUsd + costUsd) * 1e6) / 1e6;

  await prisma.generationProject.update({
    where: { id: projectId },
    data: { metadata: { ...meta, usage: prev } as object },
  });

  return entry;
}

export function getUsageFromMetadata(metadata: unknown): GenUsageSummary | null {
  if (!metadata || typeof metadata !== "object") return null;
  const usage = (metadata as Record<string, unknown>).usage;
  return (usage as GenUsageSummary) ?? null;
}
