// @ts-nocheck
import type { StubResult } from "../shared/types/execution.types";

export interface StubModelProvider {
  id: string;
  label: string;
  acquire(): Promise<void>;
  release(): void;
}

const pool: StubModelProvider[] = [
  { id: "stub-claude", label: "Stub Claude", acquire: async () => {}, release: () => {} },
  { id: "stub-gemini", label: "Stub Gemini", acquire: async () => {}, release: () => {} },
  { id: "stub-openai", label: "Stub OpenAI", acquire: async () => {}, release: () => {} },
  { id: "stub-deepseek", label: "Stub DeepSeek", acquire: async () => {}, release: () => {} },
];

export class StubModelPool {
  private available = [...pool];

  resolveModel(requested: string): StubModelProvider {
    const match =
      pool.find((p) => p.id.includes(requested.split("-")[0] ?? "") || requested.includes(p.id)) ??
      pool[0];
    return match;
  }

  async withModel<T>(modelId: string, fn: (provider: StubModelProvider) => Promise<T>): Promise<T> {
    const provider = this.resolveModel(modelId);
    await provider.acquire();
    try {
      return await fn(provider);
    } finally {
      provider.release();
    }
  }

  stats() {
    return { total: pool.length, available: this.available.length, providers: pool.map((p) => p.id) };
  }
}

export const stubModelPool = new StubModelPool();

export function buildStubResult(modelId: string, durationMs: number): StubResult {
  return {
    ok: true,
    stubId: `stub-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    modelId,
    durationMs,
    bytesOut: 0,
    message: "Stub execution complete (no text generated)",
  };
}
