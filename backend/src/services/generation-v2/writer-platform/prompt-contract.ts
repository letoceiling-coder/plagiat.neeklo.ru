// @ts-nocheck
import type {
  PromptInput,
  PromptMetadata,
  PromptOutputSchema,
  PromptPolicy,
  PromptVersion,
  PromptVariables,
} from "../shared/types/writer-platform.types";
import { PROMPT_VERSION_STUB, WRITER_PLATFORM_PHASE } from "./writer-platform.constants";

/** Prompt contract — no prompt text, no LLM calls. */
export interface PromptContract {
  input: PromptInput;
  versions: PromptVersion[];
  outputSchema: PromptOutputSchema;
}

export const DEFAULT_PROMPT_POLICY: PromptPolicy = {
  maxTokens: 8000,
  temperature: 0.4,
  allowTools: false,
  safetyLevel: "strict",
};

export function buildPromptContract(sectionTitle: string, chapterNum: number, topic: string): PromptContract {
  const variables: PromptVariables = {
    sectionTitle,
    chapterNum,
    topic,
  };

  const metadata: PromptMetadata = {
    version: PROMPT_VERSION_STUB,
    policy: DEFAULT_PROMPT_POLICY,
    outputSchemaRef: "writer-output@2E.1",
  };

  return {
    input: {
      templateId: "writer-section@2E.1",
      variables,
      metadata,
      phase: WRITER_PLATFORM_PHASE,
    },
    versions: [
      { id: "writer-section@2E.1", semver: "2E.1.0", agentId: "writer", deprecated: false },
      { id: "reviewer-section@2E.1", semver: "2E.1.0", agentId: "reviewer", deprecated: false },
    ],
    outputSchema: {
      schemaId: "writer-output@2E.1",
      fields: [
        { name: "artifactRef", type: "string", required: true, description: "Artifact reference" },
        { name: "validationOk", type: "boolean", required: true, description: "Validation result" },
      ],
    },
  };
}
