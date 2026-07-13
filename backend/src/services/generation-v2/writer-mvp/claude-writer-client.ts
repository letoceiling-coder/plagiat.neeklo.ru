// @ts-nocheck
import { env } from "../../../config/env";
import { fetchRetry } from "../../../utils/pool";
import type { WriterInput } from "../shared/types/writer-platform.types";
import type { WritingPackage } from "../shared/types/writing.types";
import type { StubTokenUsage } from "../shared/types/llm-runtime.types";
import {
  generateStubSectionText,
  pickCitationsUsed,
  pickClaimsCovered,
} from "./stub-section-generator";
import { buildClaudeWriterMessages } from "./claude-writer-prompt";
import {
  getWriterClaudeModel,
  getWriterClaudeTimeoutMs,
  isWriterLlmAvailable,
} from "./writer-production.config";

export interface ClaudeWriterClientResult {
  content: string;
  usage: StubTokenUsage;
  streamChunks: number;
  usedFallback: boolean;
}

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

function buildFallbackJson(
  writerInput: WriterInput,
  writingPackage: WritingPackage
): string {
  const generatedText = generateStubSectionText(writingPackage, writerInput);
  return JSON.stringify({
    generatedText,
    sectionId: writerInput.sectionId,
    citationsUsed: pickCitationsUsed(writingPackage),
    claimsCovered: pickClaimsCovered(writingPackage),
  });
}

function parseSseChunk(raw: string): { content?: string; usage?: Partial<StubTokenUsage> } {
  const line = raw.trim();
  if (!line.startsWith("data:")) return {};
  const payload = line.slice(5).trim();
  if (!payload || payload === "[DONE]") return {};

  try {
    const data = JSON.parse(payload) as {
      choices?: Array<{ delta?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    };
    const content = data.choices?.[0]?.delta?.content;
    const usage = data.usage
      ? {
          inputTokens: data.usage.prompt_tokens ?? 0,
          outputTokens: data.usage.completion_tokens ?? 0,
          totalTokens: data.usage.total_tokens ?? 0,
        }
      : undefined;
    return { content, usage };
  } catch {
    return {};
  }
}

async function streamOpenRouterCompletion(
  model: string,
  messages: Array<{ role: string; content: string }>,
  opts: { maxTokens: number; temperature: number }
): Promise<ClaudeWriterClientResult> {
  const body = {
    model,
    messages,
    stream: true,
    temperature: opts.temperature,
    max_tokens: opts.maxTokens,
    response_format: { type: "json_object" },
  };

  const resp = await fetchRetry(
    `${env.openrouterBaseUrl}/chat/completions`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.openrouterApiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": env.publicBaseUrl,
        "X-Title": "VKR Writer Phase 3B",
      },
      body: JSON.stringify(body),
    },
    { timeoutMs: getWriterClaudeTimeoutMs(), retries: 0 }
  );

  if (!resp.ok) {
    const err = await resp.text();
    throw new Error(`Claude writer ${model}: ${resp.status} ${err.slice(0, 300)}`);
  }

  if (!resp.body) {
    throw new Error("Claude writer: empty response body");
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let content = "";
  let streamChunks = 0;
  let usage: StubTokenUsage = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split("\n");
    buffer = parts.pop() ?? "";

    for (const part of parts) {
      const parsed = parseSseChunk(part);
      if (parsed.content) {
        content += parsed.content;
        streamChunks += 1;
      }
      if (parsed.usage && parsed.usage.totalTokens) {
        usage = parsed.usage as StubTokenUsage;
      }
    }
  }

  if (!content.trim()) {
    throw new Error("Claude writer: empty streamed content");
  }

  if (!usage.totalTokens) {
    const inputEstimate = estimateTokens(JSON.stringify(messages));
    const outputEstimate = estimateTokens(content);
    usage = {
      inputTokens: inputEstimate,
      outputTokens: outputEstimate,
      totalTokens: inputEstimate + outputEstimate,
    };
  }

  return { content: content.trim(), usage, streamChunks, usedFallback: false };
}

export async function invokeClaudeWriterClient(
  writerInput: WriterInput,
  writingPackage: WritingPackage,
  opts: { maxTokens: number; temperature: number }
): Promise<ClaudeWriterClientResult> {
  const messages = buildClaudeWriterMessages(writerInput, writingPackage);

  if (!isWriterLlmAvailable()) {
    const content = buildFallbackJson(writerInput, writingPackage);
    const outputTokens = estimateTokens(content);
    const inputTokens = estimateTokens(JSON.stringify(messages));
    return {
      content,
      usage: {
        inputTokens,
        outputTokens,
        totalTokens: inputTokens + outputTokens,
      },
      streamChunks: 1,
      usedFallback: true,
    };
  }

  return streamOpenRouterCompletion(getWriterClaudeModel(), messages, opts);
}
