// @ts-nocheck
import { invokeAgent } from "../registry/agent-runtime";
import type {
  CardValidationResult,
  ConceptGraph,
  OntologyTree,
  ResearchCard,
  SearchGraph,
  SearchPlan,
  TaxonomyResult,
} from "../shared/types/research.types";
import {
  buildMockConceptGraph,
  buildMockOntology,
  buildMockResearchCard,
  buildMockSearchGraph,
  buildMockSearchPlan,
  buildMockTaxonomy,
  isMockMode,
} from "./research-mock";

const NODE = {
  taxonomy: "node.research.taxonomy",
  card: "node.research.build_card",
  ontology: "node.research.ontology",
  concept: "node.research.concept_graph",
  searchGraph: "node.research.search_graph",
  searchPlan: "node.research.search_plan",
} as const;

export async function runTaxonomy(projectId: string, topic: string): Promise<TaxonomyResult> {
  if (isMockMode()) return buildMockTaxonomy(topic);
  return invokeAgent<TaxonomyResult>(
    "agent.taxonomy.classifier",
    { topic },
    { projectId, nodeId: NODE.taxonomy },
    "taxonomy"
  );
}

export async function runResearchCard(
  projectId: string,
  topic: string,
  taxonomy: TaxonomyResult
): Promise<ResearchCard> {
  let card: ResearchCard;
  if (isMockMode()) {
    card = buildMockResearchCard(topic, taxonomy);
  } else {
    card = await invokeAgent<ResearchCard>(
      "agent.research.card_builder",
      { topic, taxonomy_json: JSON.stringify(taxonomy) },
      { projectId, nodeId: NODE.card },
      "research_card"
    );
    try {
      const validation = await invokeAgent<CardValidationResult>(
        "agent.research.card_validator",
        { card_json: JSON.stringify(card) },
        { projectId, nodeId: NODE.card },
        "research_card"
      );
      if (!validation.ok && validation.patches) {
        card = { ...card, ...validation.patches };
      }
    } catch {
      // validator optional on failure
    }
  }
  return { ...card, version: 1, approvedAt: null };
}

export async function runOntology(
  projectId: string,
  topic: string,
  card: ResearchCard
): Promise<OntologyTree> {
  if (isMockMode()) return buildMockOntology(topic, card);
  return invokeAgent<OntologyTree>(
    "agent.ontology.builder",
    { topic, card_json: JSON.stringify(card) },
    { projectId, nodeId: NODE.ontology },
    "ontology"
  );
}

export async function runConceptGraph(
  projectId: string,
  card: ResearchCard,
  ontology: OntologyTree
): Promise<ConceptGraph> {
  if (isMockMode()) return buildMockConceptGraph(card, ontology);
  return invokeAgent<ConceptGraph>(
    "agent.concept.graph_builder",
    { card_json: JSON.stringify(card), ontology_json: JSON.stringify(ontology) },
    { projectId, nodeId: NODE.concept },
    "concept_graph"
  );
}

export async function runSearchGraph(
  projectId: string,
  card: ResearchCard,
  conceptGraph: ConceptGraph
): Promise<SearchGraph> {
  if (isMockMode()) return buildMockSearchGraph(card, conceptGraph);
  return invokeAgent<SearchGraph>(
    "agent.search.graph_builder",
    { card_json: JSON.stringify(card), concept_json: JSON.stringify(conceptGraph) },
    { projectId, nodeId: NODE.searchGraph },
    "concept_graph"
  );
}

export async function runSearchPlanner(
  projectId: string,
  card: ResearchCard,
  searchGraph: SearchGraph,
  minSources: number
): Promise<SearchPlan> {
  if (isMockMode()) return buildMockSearchPlan(card, searchGraph);
  return invokeAgent<SearchPlan>(
    "agent.search.planner",
    {
      card_json: JSON.stringify(card),
      search_graph_json: JSON.stringify(searchGraph),
      min_sources: String(minSources),
    },
    { projectId, nodeId: NODE.searchPlan },
    "search_plan"
  );
}
