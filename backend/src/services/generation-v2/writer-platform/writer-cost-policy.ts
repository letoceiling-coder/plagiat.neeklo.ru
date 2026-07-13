// @ts-nocheck
import type { AgentCostPolicy, WriterCost } from "../shared/types/writer-platform.types";
import type { AgentId } from "../shared/types/writer-platform.types";
import { AGENT_CONTRACTS } from "./writer-contract";
import { AGENT_CHAIN_ORDER, WRITER_COST_CAP_USD, WRITER_PLATFORM_PHASE } from "./writer-platform.constants";

export function getAgentCostPolicy(agentId: AgentId): AgentCostPolicy {
  const c = AGENT_CONTRACTS.find((a) => a.agentId === agentId);
  return c!.costPolicy;
}

export function estimateChainCostUsd(): number {
  return AGENT_CHAIN_ORDER.reduce((sum, id) => {
    const p = getAgentCostPolicy(id);
    return sum + p.estimatedCostUsd;
  }, 0);
}

export function buildWriterCostStub(): WriterCost {
  const byAgent = {} as Record<AgentId, number>;
  for (const id of AGENT_CHAIN_ORDER) {
    byAgent[id] = getAgentCostPolicy(id).estimatedCostUsd;
  }
  return {
    estimatedUsd: estimateChainCostUsd(),
    actualUsd: null,
    byAgent,
    capUsd: WRITER_COST_CAP_USD,
    phase: WRITER_PLATFORM_PHASE,
  };
}

export function validateCostCap(estimatedUsd: number): boolean {
  return estimatedUsd <= WRITER_COST_CAP_USD;
}
