// @ts-nocheck
import type { ProviderSession, ProviderId } from "../shared/types/llm-runtime.types";
import { LLM_RUNTIME_PHASE } from "./llm-runtime.constants";

const sessions = new Map<string, ProviderSession>();

let seq = 0;

export function createProviderSession(providerId: ProviderId): ProviderSession {
  seq += 1;
  const session: ProviderSession = {
    id: `psess-${Date.now()}-${seq}`,
    providerId,
    connectedAt: new Date().toISOString(),
    closedAt: null,
    requestCount: 0,
    stub: true,
    phase: LLM_RUNTIME_PHASE,
  };
  sessions.set(session.id, session);
  return session;
}

export function incrementSessionRequests(sessionId: string): void {
  const s = sessions.get(sessionId);
  if (s) s.requestCount += 1;
}

export function closeProviderSession(sessionId: string): ProviderSession | undefined {
  const s = sessions.get(sessionId);
  if (s) {
    s.closedAt = new Date().toISOString();
  }
  return s;
}

export function getActiveSessions(): ProviderSession[] {
  return [...sessions.values()].filter((s) => !s.closedAt);
}
