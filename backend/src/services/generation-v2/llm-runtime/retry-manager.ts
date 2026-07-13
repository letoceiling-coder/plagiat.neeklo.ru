// @ts-nocheck
import type { ProviderId } from "../shared/types/llm-runtime.types";

export function computeBackoff(attempt: number, baseMs = 1000): number {
  return baseMs * Math.pow(2, attempt);
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  maxAttempts = 3,
  onRetry?: (attempt: number, delayMs: number) => void
): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i < maxAttempts; i++) {
    try {
      return await fn();
    } catch (e) {
      lastError = e;
      if (i < maxAttempts - 1) {
        const delay = computeBackoff(i);
        onRetry?.(i + 1, delay);
        await new Promise((r) => setTimeout(r, delay));
      }
    }
  }
  throw lastError;
}

export function shouldRetryProvider(_providerId: ProviderId, attempt: number, max = 2): boolean {
  return attempt < max;
}
