// @ts-nocheck
import type { AgentContract, WriterContractBundle } from "../shared/types/writer-platform.types";
import type { AgentId } from "../shared/types/writer-platform.types";
import { AGENT_CONTRACTS, buildWriterContractBundle } from "./writer-contract";
import { MODEL_PROVIDER_CONTRACTS } from "./model-contract";
import { AGENT_CHAIN_ORDER } from "./writer-platform.constants";

class WriterRegistry {
  private contracts: AgentContract[] = [...AGENT_CONTRACTS];
  private bundle: WriterContractBundle = buildWriterContractBundle();

  listAgents(): AgentContract[] {
    return [...this.contracts];
  }

  getAgent(agentId: AgentId): AgentContract | undefined {
    return this.contracts.find((a) => a.agentId === agentId);
  }

  getContracts(): WriterContractBundle {
    return this.bundle;
  }

  getModelContracts() {
    return MODEL_PROVIDER_CONTRACTS;
  }

  getChainOrder(): AgentId[] {
    return [...AGENT_CHAIN_ORDER];
  }

  count(): number {
    return this.contracts.length;
  }
}

export const writerRegistry = new WriterRegistry();
