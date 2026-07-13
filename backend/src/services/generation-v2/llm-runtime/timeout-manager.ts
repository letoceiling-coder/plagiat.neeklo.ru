// @ts-nocheck
import type { ProviderId } from "../shared/types/llm-runtime.types";
import { DEFAULT_TIMEOUT_MS } from "./llm-runtime.constants";

export async function withTimeout<T>(fn: () => Promise<T>, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<T> {
  return Promise.race([
    fn(),
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`Timeout after ${timeoutMs}ms`)), timeoutMs)
    ),
  ]);
}

export function getTimeoutForProvider(_providerId: ProviderId): number {
  const raw = process.env.LLM_DEFAULT_TIMEOUT_MS;
  if (raw) {
    const n = Number(raw);
    if (!Number.isNaN(n) && n > 0) return n;
  }
  return DEFAULT_TIMEOUT_MS;
}
