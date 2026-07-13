// @ts-nocheck
import { env } from "../../../../config/env";
import type { ValidatorResult } from "../../shared/types/production-validation.types";

export async function validateEnvironment(): Promise<ValidatorResult> {
  const started = Date.now();
  const checks: Record<string, boolean | string> = {
    nodeVersion: process.version,
    platform: process.platform,
    cwd: process.cwd(),
    aiProvider: env.aiProvider,
    writerAdapterMode: env.writerAdapterMode,
    port: env.port,
  };

  const hasDatabaseUrl = Boolean(env.databaseUrl);
  const hasOpenRouter = Boolean(env.openrouterApiKey);
  const warnings: string[] = [];
  if (!hasDatabaseUrl) warnings.push("DATABASE_URL not set");
  if (!hasOpenRouter) warnings.push("OPENROUTER_API_KEY not set (fallback mode)");

  const status = warnings.length === 0 ? "pass" : warnings.length <= 2 ? "warn" : "fail";

  return {
    id: "environment",
    name: "Environment Validator",
    status,
    message: warnings.length ? warnings.join("; ") : "Core environment variables present",
    durationMs: Date.now() - started,
    details: { ...checks, hasDatabaseUrl, hasOpenRouter, warnings },
  };
}
