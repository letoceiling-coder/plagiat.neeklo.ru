// @ts-nocheck
import type {
  MultiAgentChainSpec,
  QualityFeedbackLoopSpec,
} from "../shared/types/writer-platform.types";
import { AGENT_CHAIN_ORDER, AGENT_CHAIN_VERSION, MAX_REVISION_CYCLES, WRITER_PLATFORM_PHASE } from "./writer-platform.constants";

export const MULTI_AGENT_CHAIN: MultiAgentChainSpec = {
  version: AGENT_CHAIN_VERSION,
  agents: [...AGENT_CHAIN_ORDER],
  phase: WRITER_PLATFORM_PHASE,
};

export function getChainPosition(agentId: (typeof AGENT_CHAIN_ORDER)[number]): number {
  return AGENT_CHAIN_ORDER.indexOf(agentId);
}

export function getNextAgent(current: (typeof AGENT_CHAIN_ORDER)[number] | null): (typeof AGENT_CHAIN_ORDER)[number] | null {
  if (!current) return AGENT_CHAIN_ORDER[0] ?? null;
  const idx = AGENT_CHAIN_ORDER.indexOf(current);
  return AGENT_CHAIN_ORDER[idx + 1] ?? null;
}

export function describeChain(): Array<{ order: number; agentId: string; label: string }> {
  return AGENT_CHAIN_ORDER.map((id, i) => ({
    order: i + 1,
    agentId: id,
    label: id.replace(/_/g, " "),
  }));
}
