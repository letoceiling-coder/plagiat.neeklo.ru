// @ts-nocheck
import { env } from "../../../config/env";
import type {
  ConceptGraph,
  OntologyTree,
  ResearchCard,
  SearchGraph,
  SearchPlan,
  TaxonomyResult,
} from "../shared/types/research.types";

function inferDomain(topic: string): string {
  if (/юрид|прав|legal|договор|иск/i.test(topic)) return "law";
  if (/эконом|финанс|бухгал/i.test(topic)) return "economics";
  if (/управлен|менедж|hr\b/i.test(topic)) return "management";
  if (/педагог|образован/i.test(topic)) return "pedagogy";
  if (/it|програм|информ|цифров|ai\b|ии\b/i.test(topic)) return "it";
  return "general";
}

export function buildMockTaxonomy(topic: string): TaxonomyResult {
  const domain = inferDomain(topic);
  return {
    domain,
    subdomain: domain === "law" ? "корпоративное право" : "прикладные исследования",
    academicField: domain === "it" ? "Информатика и вычислительная техника" : "Экономика и управление",
    speciality: "38.03.01",
    specialization: "Экономика",
    confidence: 0.82,
  };
}

export function buildMockResearchCard(topic: string, taxonomy: TaxonomyResult): ResearchCard {
  const objectMatch = topic.match(/(?:на примере|в\s+)([А-ЯA-Z][^,.«»"]+)/i);
  const object = objectMatch?.[1]?.trim() ?? null;
  return {
    domain: taxonomy.domain,
    subdomain: taxonomy.subdomain,
    academicField: taxonomy.academicField,
    speciality: taxonomy.speciality,
    specialization: taxonomy.specialization,
    object,
    subject: `Процессы и механизмы, связанные с темой «${topic.slice(0, 80)}»`,
    goal: `Разработать теоретические основы и практические рекомендации по теме «${topic.slice(0, 100)}» для повышения эффективности управленческих решений.`,
    tasks: [
      "Раскрыть понятийный аппарат и теоретические основы исследуемой проблемы",
      "Провести анализ современного состояния и зарубежного опыта",
      "Выявить проблемы и факторы, влияющие на объект исследования",
      "Разработать практические рекомендации и меры совершенствования",
    ],
    methods: ["анализ", "синтез", "сравнение", "обобщение", "моделирование"],
    researchType: object ? "mixed" : "theoretical",
    researchQuestions: [
      `Каковы современные подходы к проблеме «${topic.slice(0, 60)}»?`,
      `Какие факторы определяют эффективность решений в данной области?`,
    ],
    hypothesis: object ? `Комплекс мер позволит повысить эффективность деятельности ${object}` : null,
    novelty: `Систематизированы современные подходы и предложен комплекс рекомендаций по теме «${topic.slice(0, 80)}» с учётом отечественной практики.`,
    practicalValue: "Результаты могут быть использованы организациями и специалистами при разработке управленческих решений и нормативных документов.",
    limitations: ["Ограниченный доступ к закрытым данным организаций", "Временные рамки исследования"],
    expectedResults: [
      "Структурированная теоретическая база по теме",
      "Практические рекомендации для объекта исследования",
    ],
    practicalPart: object ? `Анализ деятельности ${object} и разработка рекомендаций` : "Качественный анализ практики применения",
    experimentType: object ? "case_study" : "none",
    keyConcepts: ["теория", "методология", "эффективность", "управление", "анализ"],
    keywords: topic
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 3)
      .slice(0, 8)
      .concat(["вкр", "исследование", "рекомендации", "анализ", "методы"]),
    technologies: taxonomy.domain === "it" ? ["API", "базы данных", "аналитика"] : [],
    requiredStandards: ["ГОСТ 7.0.5-2008", "ГОСТ 7.1-2003"],
    requiredLaws: taxonomy.domain === "law" ? ["ГК РФ", "ТК РФ"] : ["ФЗ «Об образовании»"],
    legalBase: ["Конституция РФ", "ФЗ «Об образовании в РФ»"],
    expectedStructure: "Введение; 3 главы (теория, анализ, рекомендации); заключение; список литературы; приложения",
    confidence: { overall: 0.78, taxonomy: taxonomy.confidence, goal: 0.8 },
    version: 1,
    approvedAt: null,
  };
}

export function buildMockOntology(topic: string, card: ResearchCard): OntologyTree {
  const root = "ont-root";
  const nodes = [
    { id: root, label: card.domain, kind: "domain" as const, depth: 0 },
    { id: "ont-subject", label: card.subject.slice(0, 60), kind: "concept" as const, depth: 1 },
    ...card.keyConcepts.map((c, i) => ({
      id: `ont-c-${i}`,
      label: c,
      kind: "concept" as const,
      depth: 2,
    })),
  ];
  const edges = nodes.slice(1).map((n) => ({ from: n.id, to: root, rel: "part_of" as const }));
  return { root, nodes, edges };
}

export function buildMockConceptGraph(card: ResearchCard, ontology: OntologyTree): ConceptGraph {
  const nodes = ontology.nodes.map((n) => ({ id: n.id, label: n.label, weight: 0.7 }));
  const edges = ontology.edges.map((e) => ({ from: e.from, to: e.to, rel: e.rel, weight: 0.6 }));
  return { nodes, edges, keyConceptIds: nodes.slice(1, 4).map((n) => n.id) };
}

export function buildMockSearchGraph(card: ResearchCard, conceptGraph: ConceptGraph): SearchGraph {
  const nodes = [
    ...conceptGraph.nodes.map((n) => ({ id: n.id, label: n.label, kind: "concept" as const })),
    ...card.keywords.slice(0, 5).map((k, i) => ({ id: `kw-${i}`, label: k, kind: "keyword" as const })),
  ];
  const weightedQueries = card.keywords.slice(0, 8).map((q, i) => ({ query: q, weight: 1 - i * 0.05 }));
  const queryEdges = weightedQueries.slice(0, 5).map((q, i) => ({
    from: nodes[0]?.id ?? "kw-0",
    to: nodes[i + 1]?.id ?? `kw-${i}`,
    query: q.query,
    weight: q.weight,
  }));
  return { nodes, queryEdges, weightedQueries };
}

export function buildMockSearchPlan(card: ResearchCard, searchGraph: SearchGraph): SearchPlan {
  const queries = searchGraph.weightedQueries.map((q) => q.query);
  return {
    passes: [
      { id: "pass_keywords", priority: 1, queries: queries.slice(0, 5), limit: 40 },
      { id: "pass_concepts", priority: 2, queries: card.keyConcepts, limit: 30 },
      { id: "pass_subtopics", priority: 3, queries: card.researchQuestions, limit: 25 },
      { id: "pass_technologies", priority: 4, queries: card.technologies.length ? card.technologies : ["методы исследования"], limit: 20 },
      { id: "pass_object", priority: 5, queries: card.object ? [card.object, `${card.object} анализ`] : [card.subject.slice(0, 50)], limit: 15 },
    ],
    stopConditions: {
      minVerifiedSources: env.genMinSources,
      minCompositeScore: 55,
      maxPasses: 5,
    },
  };
}

export function isMockMode(): boolean {
  return env.genMockMode || env.aiProvider === "mock" || !env.openrouterApiKey;
}
