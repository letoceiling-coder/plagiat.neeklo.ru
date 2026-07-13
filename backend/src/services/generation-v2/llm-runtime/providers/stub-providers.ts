// @ts-nocheck
import { StubLLMProviderBase } from "../provider-interface";
import type { ProviderId } from "../shared/types/llm-runtime.types";

class StubOpenAIProvider extends StubLLMProviderBase {
  readonly id: ProviderId = "stub-openai";
  readonly label = "Stub OpenAI";
}

class StubClaudeProvider extends StubLLMProviderBase {
  readonly id: ProviderId = "stub-claude";
  readonly label = "Stub Claude";
}

class StubGeminiProvider extends StubLLMProviderBase {
  readonly id: ProviderId = "stub-gemini";
  readonly label = "Stub Gemini";
}

class StubDeepSeekProvider extends StubLLMProviderBase {
  readonly id: ProviderId = "stub-deepseek";
  readonly label = "Stub DeepSeek";
}

export const stubProviders = {
  openai: new StubOpenAIProvider(),
  claude: new StubClaudeProvider(),
  gemini: new StubGeminiProvider(),
  deepseek: new StubDeepSeekProvider(),
};

export type StubProviderKey = keyof typeof stubProviders;
