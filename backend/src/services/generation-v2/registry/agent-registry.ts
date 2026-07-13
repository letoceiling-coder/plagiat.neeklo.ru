// @ts-nocheck
export interface AgentDefinition {
  id: string;
  version: string;
  role: string;
  modelSlot?: string;
  promptId?: string;
  temperature?: number;
  maxTokens?: number;
}

export class AgentRegistry {
  private agents = new Map<string, AgentDefinition>();

  register(agent: AgentDefinition): void {
    this.agents.set(`${agent.id}@${agent.version}`, agent);
  }

  get(agentId: string, version: string): AgentDefinition | undefined {
    return this.agents.get(`${agentId}@${version}`);
  }

  list(): AgentDefinition[] {
    return [...this.agents.values()];
  }
}

export const agentRegistry = new AgentRegistry();
