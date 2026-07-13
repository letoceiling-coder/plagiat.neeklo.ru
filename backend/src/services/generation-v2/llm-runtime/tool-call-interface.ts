// @ts-nocheck
import type { ToolCallStub } from "../shared/types/llm-runtime.types";
import { LLM_RUNTIME_PHASE } from "./llm-runtime.constants";

let seq = 0;

/** Tool call infrastructure — stub only, no execution. */
export function createStubToolCall(name: string, argsRef: string): ToolCallStub {
  seq += 1;
  return {
    id: `tool-${Date.now()}-${seq}`,
    name,
    argumentsRef: argsRef,
    resultRef: null,
    phase: LLM_RUNTIME_PHASE,
  };
}

export interface ToolCallInterface {
  register(name: string, handlerRef: string): void;
  invoke(call: ToolCallStub): ToolCallStub;
}

export const toolCallInterface: ToolCallInterface = {
  register(_name, _handlerRef) {},
  invoke(call) {
    return { ...call, resultRef: null };
  },
};
