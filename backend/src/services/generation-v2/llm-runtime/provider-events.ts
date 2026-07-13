// @ts-nocheck
import type { ProviderEvent, ProviderEventName, ProviderId } from "../shared/types/llm-runtime.types";

let seq = 0;
const events: ProviderEvent[] = [];

export function emitProviderEvent(
  name: ProviderEventName,
  providerId: ProviderId | null = null,
  meta?: Record<string, unknown>
): ProviderEvent {
  seq += 1;
  const evt: ProviderEvent = {
    id: `pevt-${Date.now()}-${seq}`,
    at: new Date().toISOString(),
    name,
    providerId,
    meta,
  };
  events.push(evt);
  if (events.length > 500) events.shift();
  return evt;
}

export function listProviderEvents(limit = 100): ProviderEvent[] {
  return events.slice(-limit);
}

export function resetProviderEvents(): void {
  events.length = 0;
}

export const PROVIDER_EVENT_CATALOG: Array<{ name: ProviderEventName; description: string }> = [
  { name: "ProviderConnected", description: "Stub provider connected" },
  { name: "ProviderDisconnected", description: "Stub provider closed" },
  { name: "RequestStarted", description: "LLM request started (stub)" },
  { name: "RequestCompleted", description: "LLM request completed (stub)" },
  { name: "RequestFailed", description: "LLM request failed" },
  { name: "FallbackTriggered", description: "Fallback to next provider" },
  { name: "CircuitOpened", description: "Circuit breaker opened" },
  { name: "CircuitClosed", description: "Circuit breaker closed" },
  { name: "QuotaExceeded", description: "Quota limit reached" },
  { name: "RateLimited", description: "Rate limit applied" },
];
