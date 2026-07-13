// @ts-nocheck
import { env } from "../../../config/env";

export type WriterAdapterMode = "production" | "stub";

export function getWriterAdapterMode(): WriterAdapterMode {
  const mode = (process.env.WRITER_ADAPTER_MODE ?? "production").toLowerCase();
  return mode === "stub" ? "stub" : "production";
}

export function getWriterClaudeModel(): string {
  return process.env.WRITER_CLAUDE_MODEL ?? env.writerClaudeModel ?? "anthropic/claude-3.5-sonnet";
}

export function isWriterLlmAvailable(): boolean {
  if (env.genMockMode || env.aiProvider === "mock") return false;
  return Boolean(env.openrouterApiKey?.trim());
}

export function getWriterClaudeTimeoutMs(): number {
  const raw = process.env.WRITER_CLAUDE_TIMEOUT_MS;
  if (raw) {
    const n = Number(raw);
    if (!Number.isNaN(n) && n > 0) return n;
  }
  return 120_000;
}

export function getWriterClaudeMaxRetries(): number {
  const raw = process.env.WRITER_CLAUDE_MAX_RETRIES;
  if (raw) {
    const n = Number(raw);
    if (!Number.isNaN(n) && n >= 0) return n;
  }
  return env.genMaxRetries ?? 2;
}
