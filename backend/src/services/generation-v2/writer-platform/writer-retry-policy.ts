// @ts-nocheck
import type { AgentRetryPolicy, WriterState } from "../shared/types/writer-platform.types";
import { AGENT_CONTRACTS } from "./writer-contract";

export const WRITER_RETRY_POLICY = {
  maxRevisionCycles: 2,
  maxRetriesPerAgent: 2,
  backoffMs: 3000,
  retryOn: ["validation_fail", "quality_fail", "timeout"] as const,
};

export function getAgentRetryPolicy(agentId: string): AgentRetryPolicy {
  const c = AGENT_CONTRACTS.find((a) => a.agentId === agentId);
  return c?.retryPolicy ?? { maxRetries: 2, backoffMs: 3000, retryOn: ["validation_fail"] };
}

export function shouldRetryWriter(state: WriterState, revisionCount: number): boolean {
  return (state === "Rejected" || state === "Validation") && revisionCount < WRITER_RETRY_POLICY.maxRevisionCycles;
}

export function computeRetryBackoff(attempt: number, baseMs = WRITER_RETRY_POLICY.backoffMs): number {
  return baseMs * Math.pow(2, attempt);
}
