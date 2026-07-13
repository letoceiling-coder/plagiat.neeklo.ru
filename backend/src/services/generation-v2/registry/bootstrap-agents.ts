// @ts-nocheck
import { agentRegistry } from "./agent-registry";
import { bootstrapPrompts } from "../prompts/bootstrap";

const AGENTS = [
  { id: "agent.taxonomy.classifier", version: "1.0.0", role: "Taxonomy Classifier", purpose: "taxonomy", promptId: "research.taxonomy.system", temperature: 0.1 },
  { id: "agent.research.card_builder", version: "1.0.0", role: "Research Card Builder", purpose: "research_card", promptId: "research.card.system", temperature: 0.3 },
  { id: "agent.research.card_validator", version: "1.0.0", role: "Research Card Validator", purpose: "research_card", promptId: "research.card.validator", temperature: 0.1 },
  { id: "agent.ontology.builder", version: "1.0.0", role: "Ontology Builder", purpose: "ontology", promptId: "research.ontology.system", temperature: 0.35 },
  { id: "agent.concept.graph_builder", version: "1.0.0", role: "Concept Graph Builder", purpose: "concept_graph", promptId: "research.concept.system", temperature: 0.35 },
  { id: "agent.search.graph_builder", version: "1.0.0", role: "Search Graph Builder", purpose: "concept_graph", promptId: "research.search_graph.system", temperature: 0.3 },
  { id: "agent.search.planner", version: "1.0.0", role: "Search Planner", purpose: "search_plan", promptId: "research.search_plan.system", temperature: 0.25 },
] as const;

let bootstrapped = false;

export function bootstrapAgents(): void {
  if (bootstrapped) return;
  bootstrapPrompts();
  for (const a of AGENTS) {
    agentRegistry.register({
      id: a.id,
      version: a.version,
      role: a.role,
      modelSlot: a.purpose,
      promptId: a.promptId,
      temperature: a.temperature,
      maxTokens: 4096,
    });
  }
  bootstrapped = true;
}

export function getAgentMeta(agentId: string) {
  bootstrapAgents();
  return agentRegistry.get(agentId, "1.0.0");
}
