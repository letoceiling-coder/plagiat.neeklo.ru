// @ts-nocheck
import { env } from "../../../config/env";

export type AgentPurpose =
  | "classify"
  | "taxonomy"
  | "research_card"
  | "ontology"
  | "concept_graph"
  | "search_plan";

const PURPOSE_PROFILE: Record<AgentPurpose, keyof typeof env & string> = {
  classify: "genModelClassify",
  taxonomy: "genModelClassify",
  research_card: "genModelPlan",
  ontology: "genModelPlan",
  concept_graph: "genModelPlan",
  search_plan: "genModelClassify",
};

const ENV_OVERRIDE: Partial<Record<AgentPurpose, string>> = {
  classify: "GEN_V2_MODEL_CLASSIFY",
  taxonomy: "GEN_V2_MODEL_TAXONOMY",
  research_card: "GEN_V2_MODEL_RESEARCH",
  ontology: "GEN_V2_MODEL_RESEARCH",
  concept_graph: "GEN_V2_MODEL_RESEARCH",
  search_plan: "GEN_V2_MODEL_SEARCH",
};

export interface ModelRouteRequest {
  purpose: AgentPurpose;
  agentId?: string;
  projectId?: string;
}

export interface ModelRouteResult {
  modelId: string;
  provider: "openrouter";
}

export class ModelRouter {
  route(request: ModelRouteRequest): ModelRouteResult {
    const envKey = ENV_OVERRIDE[request.purpose];
    if (envKey && process.env[envKey]) {
      return { modelId: process.env[envKey]!, provider: "openrouter" };
    }
    const profileKey = PURPOSE_PROFILE[request.purpose];
    const modelId = env[profileKey as keyof typeof env] as string;
    return { modelId, provider: "openrouter" };
  }
}

export const modelRouter = new ModelRouter();
