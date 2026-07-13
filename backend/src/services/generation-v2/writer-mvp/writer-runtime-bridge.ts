// @ts-nocheck
import type { LLMRequest, ProviderId, StubTokenUsage } from "../shared/types/llm-runtime.types";
import { checkRateLimit } from "../llm-runtime/rate-limiter";
import { isCircuitOpen, recordFailure, recordSuccess } from "../llm-runtime/circuit-breaker";
import { withTimeout, getTimeoutForProvider } from "../llm-runtime/timeout-manager";
import { withRetry } from "../llm-runtime/retry-manager";
import { trackCost, estimateCost, getCostTotal } from "../llm-runtime/cost-tracker";
import { trackUsage } from "../llm-runtime/usage-tracker";
import { modelRegistry } from "../llm-runtime/model-registry";
import { DEFAULT_COST_CAP_USD } from "../llm-runtime/llm-runtime.constants";
import { getWriterClaudeMaxRetries, getWriterClaudeTimeoutMs } from "./writer-production.config";

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function acquireRateLimit(providerId: ProviderId): Promise<void> {
  let rate = checkRateLimit(providerId);
  let attempts = 0;
  while (!rate.allowed && attempts < 120) {
    await sleep(Math.max(50, rate.retryAfterMs));
    rate = checkRateLimit(providerId);
    attempts += 1;
  }
  if (!rate.allowed) {
    throw new Error(`Writer rate limited, retry after ${rate.retryAfterMs}ms`);
  }
}

export interface WriterLlmInvokeResult {
  content: string;
  usage: StubTokenUsage;
  streamChunks: number;
  usedFallback: boolean;
}

export interface WriterRuntimeExecuteResult extends WriterLlmInvokeResult {
  latencyMs: number;
  costUsd: number;
}

export async function executeWriterWithRuntime(
  providerId: ProviderId,
  modelId: string,
  request: LLMRequest,
  invoke: () => Promise<WriterLlmInvokeResult>
): Promise<WriterRuntimeExecuteResult> {
  await acquireRateLimit(providerId);

  if (getCostTotal() + 0.05 > DEFAULT_COST_CAP_USD) {
    throw new Error("Writer cost cap exceeded");
  }

  if (isCircuitOpen(providerId)) {
    throw new Error(`Writer circuit open for ${providerId}`);
  }

  const timeoutMs = getWriterClaudeTimeoutMs();
  const maxAttempts = getWriterClaudeMaxRetries() + 1;
  const started = Date.now();

  let result: WriterLlmInvokeResult;
  try {
    result = await withRetry(
      () => withTimeout(() => invoke(), timeoutMs),
      maxAttempts
    );
    recordSuccess(providerId);
  } catch (e) {
    recordFailure(providerId);
    throw e;
  }

  const latencyMs = Date.now() - started;
  const pricingModel = modelRegistry.get(modelId) ?? modelRegistry.get("stub-claude/sonnet");
  const costUsd = pricingModel
    ? estimateCost(
        result.usage.inputTokens,
        result.usage.outputTokens,
        pricingModel.costInputPer1k,
        pricingModel.costOutputPer1k
      )
    : 0.002;

  const costCheck = trackCost(costUsd);
  if (!costCheck.allowed) {
    throw new Error("Writer cost cap exceeded");
  }
  trackUsage(providerId, result.usage);

  return { ...result, latencyMs, costUsd };
}
