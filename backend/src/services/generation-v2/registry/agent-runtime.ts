// @ts-nocheck
import { callLlmAdapter } from "../adapters/llm.adapter";
import { modelRouter, type AgentPurpose } from "../models/model-router";
import { promptRegistry } from "../registry/prompt-registry";
import { getAgentMeta } from "../registry/bootstrap-agents";
import { generationV2Metrics } from "../shared/metrics/metrics.impl";
import { env } from "../../../config/env";

export interface AgentInvokeContext {
  projectId: string;
  nodeId: string;
}

export async function invokeAgent<T>(
  agentId: string,
  variables: Record<string, string>,
  ctx: AgentInvokeContext,
  purpose: AgentPurpose
): Promise<T> {
  const agent = getAgentMeta(agentId);
  if (!agent?.promptId) throw new Error(`Agent not registered: ${agentId}`);

  const started = Date.now();
  const route = modelRouter.route({ purpose, agentId, projectId: ctx.projectId });
  const messages = promptRegistry.render(agent.promptId, "1.0.0", variables);

  const { content } = await callLlmAdapter({
    model: route.modelId,
    messages,
    temperature: agent.temperature ?? 0.3,
    maxTokens: agent.maxTokens ?? 4096,
    json: true,
    projectId: ctx.projectId,
    purpose: purpose === "taxonomy" || purpose === "classify" ? "classify" : purpose === "search_plan" ? "plan" : "plan",
  });

  let parsed: T;
  try {
    parsed = JSON.parse(content) as T;
  } catch {
    throw new Error(`Agent ${agentId}: invalid JSON output`);
  }

  await generationV2Metrics.record({
    projectId: ctx.projectId,
    nodeId: ctx.nodeId,
    agentId,
    modelId: route.modelId,
    latencyMs: Date.now() - started,
    tokensIn: Math.ceil(JSON.stringify(messages).length / 4),
    tokensOut: Math.ceil(content.length / 4),
  });

  if (env.genMockMode) {
    // metrics already recorded; mock path uses V1 mock in adapter
  }

  return parsed;
}
