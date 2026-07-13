// @ts-nocheck
import { env } from "../../../../config/env";
import type { ValidatorResult } from "../../shared/types/production-validation.types";

export async function validateOpenRouter(): Promise<ValidatorResult> {
  const started = Date.now();
  if (!env.openrouterApiKey) {
    return {
      id: "openrouter",
      name: "OpenRouter Validator",
      status: "warn",
      message: "OPENROUTER_API_KEY not set — Writer uses runtime fallback",
      durationMs: Date.now() - started,
      details: { model: env.openrouterModel, writerModel: env.writerClaudeModel, mode: "fallback" },
    };
  }

  try {
    const res = await fetch(`${env.openrouterBaseUrl}/models`, {
      headers: { Authorization: `Bearer ${env.openrouterApiKey}` },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      return {
        id: "openrouter",
        name: "OpenRouter Validator",
        status: "fail",
        message: `OpenRouter API HTTP ${res.status}`,
        durationMs: Date.now() - started,
      };
    }

    const data = (await res.json()) as { data?: unknown[] };
    return {
      id: "openrouter",
      name: "OpenRouter Validator",
      status: "pass",
      message: `OpenRouter reachable, ${data.data?.length ?? "?"} models`,
      durationMs: Date.now() - started,
      details: {
        model: env.openrouterModel,
        writerModel: env.writerClaudeModel,
        modelsCount: data.data?.length,
      },
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "OpenRouter check failed";
    return {
      id: "openrouter",
      name: "OpenRouter Validator",
      status: "fail",
      message: msg,
      durationMs: Date.now() - started,
    };
  }
}
