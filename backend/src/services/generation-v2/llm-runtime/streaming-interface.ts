// @ts-nocheck
import type { LLMRequest, StreamChunkStub, StubResponse } from "../shared/types/llm-runtime.types";
import type { LLMProvider } from "./provider-interface";

/** Streaming infrastructure — no token content in Phase 2F. */
export async function collectStubStream(
  provider: LLMProvider,
  request: LLMRequest
): Promise<{ chunks: StreamChunkStub[]; response: StubResponse }> {
  const chunks: StreamChunkStub[] = [];
  const gen = provider.stream(request);
  let result = await gen.next();
  while (!result.done) {
    chunks.push(result.value);
    result = await gen.next();
  }
  return { chunks, response: result.value as StubResponse };
}

export function createStreamIterator(provider: LLMProvider, request: LLMRequest): AsyncGenerator<StreamChunkStub> {
  return (async function* () {
    for await (const chunk of provider.stream(request)) {
      if ("index" in chunk) yield chunk;
    }
  })();
}
