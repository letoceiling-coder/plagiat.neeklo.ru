// @ts-nocheck
/**
 * V1 LLM adapter — единственная точка вызова legacy LLM из V2.
 */
import { chatCompletion, type LlmMessage, type LlmPurpose } from "../../generation/llm";

export type { LlmMessage };

export async function callLlmAdapter(input: {
  model: string;
  messages: LlmMessage[];
  temperature?: number;
  maxTokens?: number;
  json?: boolean;
  projectId?: string;
  purpose?: LlmPurpose;
}): Promise<{ content: string }> {
  const content = await chatCompletion(input.model, input.messages, {
    temperature: input.temperature,
    maxTokens: input.maxTokens,
    json: input.json,
    projectId: input.projectId,
    purpose: input.purpose ?? "other",
  });
  return { content };
}
