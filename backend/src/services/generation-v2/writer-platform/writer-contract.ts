// @ts-nocheck
import type {
  AgentContract,
  SchemaField,
  WriterContractBundle,
  WriterEventName,
} from "../shared/types/writer-platform.types";
import { AGENT_CHAIN_ORDER, AGENT_LABELS, ARTIFACT_BY_AGENT, WRITER_PLATFORM_PHASE } from "./writer-platform.constants";

const baseInput: SchemaField[] = [
  { name: "sessionId", type: "string", required: true, description: "Writer session id" },
  { name: "taskId", type: "string", required: true, description: "Generation task id" },
  { name: "contextRef", type: "string", required: true, description: "WriterContext ref" },
  { name: "priorArtifactRef", type: "string", required: false, description: "Previous agent artifact" },
];

const baseOutput: SchemaField[] = [
  { name: "artifactId", type: "string", required: true, description: "Agent artifact id" },
  { name: "validationOk", type: "boolean", required: true, description: "Validation passed" },
  { name: "score", type: "number", required: true, description: "Agent quality score 0-100" },
  { name: "contentRef", type: "null", required: true, description: "No text in 2E" },
];

function agentContract(agentId: (typeof AGENT_CHAIN_ORDER)[number], role: string, extraIn: SchemaField[] = []): AgentContract {
  return {
    agentId,
    label: AGENT_LABELS[agentId],
    role,
    inputSchema: [...baseInput, ...extraIn],
    outputSchema: [...baseOutput],
    events: [`${agentId}.Started`, `${agentId}.Completed`, `${agentId}.Failed`],
    metrics: ["durationMs", "validationScore", "retryCount", "estimatedCostUsd"],
    retryPolicy: { maxRetries: 2, backoffMs: 3000, retryOn: ["validation_fail", "timeout"] },
    costPolicy: { maxCostUsd: 0.25, estimatedCostUsd: 0.08, tokenBudgetCap: 8000, billable: false },
    validationRules: [
      { code: "NO_TEXT", message: "Phase 2E: artifact must not contain generated text", severity: "error" },
      { code: "SCORE_RANGE", message: "Score must be 0-100", severity: "error" },
    ],
    artifactKind: ARTIFACT_BY_AGENT[agentId] as AgentContract["artifactKind"],
    phase: WRITER_PLATFORM_PHASE,
  };
}

export const AGENT_CONTRACTS: AgentContract[] = [
  agentContract("writer", "Primary section author (stub)", [
    { name: "writingPackageRef", type: "string", required: true, description: "2B writing package" },
    { name: "promptContractRef", type: "string", required: true, description: "Prompt contract ref" },
  ]),
  agentContract("reviewer", "Structural & argument review"),
  agentContract("fact_checker", "Fact verification against evidence"),
  agentContract("citation_validator", "Citation format & density"),
  agentContract("consistency_checker", "Cross-section consistency"),
  agentContract("academic_style_checker", "Academic tone & structure"),
  agentContract("terminology_checker", "Terminology alignment"),
  agentContract("humanizer", "Anti-AI & readability (config only)"),
  agentContract("quality_gate", "Final approval gate"),
];

export const WRITER_INPUT_SCHEMA: SchemaField[] = [
  { name: "taskId", type: "string", required: true, description: "Generation task id" },
  { name: "projectId", type: "string", required: true, description: "Project id" },
  { name: "sectionId", type: "string", required: true, description: "Section id" },
  { name: "chapterNum", type: "number", required: true, description: "Chapter number" },
  { name: "writingPackageRef", type: "string", required: true, description: "Writing package ref" },
  { name: "generationTaskRef", type: "string", required: true, description: "2C task ref" },
  { name: "targetModelSlot", type: "string", required: true, description: "Model slot (no LLM in 2E)" },
  { name: "promptVersion", type: "string", required: true, description: "Prompt contract version" },
  { name: "tokenBudgetCap", type: "number", required: true, description: "Token cap" },
  { name: "expectedLengthWords", type: "number", required: true, description: "Target words" },
];

export const WRITER_OUTPUT_SCHEMA: SchemaField[] = [
  { name: "taskId", type: "string", required: true, description: "Task id" },
  { name: "sessionId", type: "string", required: true, description: "Session id" },
  { name: "artifactId", type: "string", required: true, description: "Writer artifact id" },
  { name: "status", type: "WriterState", required: true, description: "Final writer state" },
  { name: "contentRef", type: "null", required: true, description: "No text in 2E" },
  { name: "wordCount", type: "number", required: true, description: "Stub word count" },
  { name: "qualityScore", type: "number", required: true, description: "Overall quality" },
];

export const WRITER_EVENTS: WriterEventName[] = [
  "WriterStarted",
  "WriterCompleted",
  "WriterFailed",
  "ReviewStarted",
  "ReviewCompleted",
  "ValidationStarted",
  "ValidationCompleted",
  "QualityPassed",
  "QualityFailed",
  "RetryRequested",
  "RetryFinished",
];

export function buildWriterContractBundle(): WriterContractBundle {
  return {
    writer: {
      input: WRITER_INPUT_SCHEMA,
      output: WRITER_OUTPUT_SCHEMA,
      context: [
        { name: "projectId", type: "string", required: true, description: "Project" },
        { name: "topic", type: "string", required: true, description: "Topic" },
        { name: "sectionTitle", type: "string", required: true, description: "Section title" },
        { name: "evidencePackRefs", type: "string[]", required: true, description: "Evidence refs" },
      ],
      metadata: [
        { name: "sessionId", type: "string", required: true, description: "Session" },
        { name: "agentChainVersion", type: "string", required: true, description: "Chain version" },
        { name: "promptVersion", type: "string", required: true, description: "Prompt version" },
      ],
      execution: [
        { name: "sessionId", type: "string", required: true, description: "Session" },
        { name: "state", type: "WriterState", required: true, description: "State" },
        { name: "agents", type: "AgentExecutionStub[]", required: true, description: "Agent runs" },
      ],
      statistics: [
        { name: "agentsRun", type: "number", required: true, description: "Agents executed" },
        { name: "retryCount", type: "number", required: true, description: "Retries" },
      ],
      quality: [
        { name: "overallScore", type: "number", required: true, description: "Overall" },
        { name: "qualityGatePassed", type: "boolean", required: true, description: "Gate pass" },
      ],
      cost: [
        { name: "estimatedUsd", type: "number", required: true, description: "Estimate only" },
        { name: "actualUsd", type: "null", required: true, description: "Not tracked in 2E" },
      ],
      log: [
        { name: "id", type: "string", required: true, description: "Log id" },
        { name: "message", type: "string", required: true, description: "Message" },
      ],
      events: WRITER_EVENTS,
    },
    agents: AGENT_CONTRACTS,
    prompt: {
      input: [{ name: "templateId", type: "string", required: true, description: "Template id" }],
      variables: [{ name: "sectionTitle", type: "string", required: true, description: "Section title" }],
      metadata: [{ name: "version", type: "string", required: true, description: "Version" }],
      version: [{ name: "semver", type: "string", required: true, description: "Semver" }],
      policy: [{ name: "maxTokens", type: "number", required: true, description: "Max tokens" }],
      outputSchema: [{ name: "schemaId", type: "string", required: true, description: "Output schema" }],
    },
    models: [
      { providerId: "writer-slot", slot: "writer", interface: "WriterModelProvider", implemented: false, phase: WRITER_PLATFORM_PHASE },
      { providerId: "reviewer-slot", slot: "reviewer", interface: "ReviewerModelProvider", implemented: false, phase: WRITER_PLATFORM_PHASE },
      { providerId: "fact-slot", slot: "fact", interface: "FactModelProvider", implemented: false, phase: WRITER_PLATFORM_PHASE },
      { providerId: "editor-slot", slot: "editor", interface: "EditorModelProvider", implemented: false, phase: WRITER_PLATFORM_PHASE },
      { providerId: "humanizer-slot", slot: "humanizer", interface: "HumanizerProvider", implemented: false, phase: WRITER_PLATFORM_PHASE },
    ],
    phase: WRITER_PLATFORM_PHASE,
  };
}
