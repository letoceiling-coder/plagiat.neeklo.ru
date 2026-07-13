// @ts-nocheck
import type { PlanningContext, PlanningLoadResult } from "../shared/types/planning.types";
export type { PlanningLoadResult };

export function buildPlanningContext(input: PlanningLoadResult): PlanningContext {
  return {
    projectId: input.projectId,
    topic: input.topic,
    domain: input.domain,
    card: input.card,
    graph: input.graph,
    evidencePacks: input.evidencePacks,
    topicPack: input.topicPack,
    readinessScore: input.readinessScore,
    readinessPassed: input.readinessPassed,
    chapterReadiness: input.chapterReadiness,
    sources: input.sources,
    claims: input.claims,
    concepts: input.concepts,
    entities: input.entities,
  };
}
