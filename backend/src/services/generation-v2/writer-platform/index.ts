// @ts-nocheck
export {
  getWriterPlatformOverview,
  getWriterPlatformContracts,
  getWriterPlatformAgents,
  getWriterPlatformStateMachine,
  getWriterPlatformEvents,
  getWriterPlatformMetricsStub,
  getWriterPlatformResponse,
  runWriterPlatformPhase2E,
} from "./writer-platform-handler";

export { writerRegistry } from "./writer-registry";
export { MULTI_AGENT_CHAIN, describeChain } from "./multi-agent-chain";
export { QUALITY_FEEDBACK_LOOP } from "./quality-feedback-loop";
export { WRITER_STATE_MACHINE, canWriterTransition, transitionWriterState } from "./writer-state-machine";
export { buildWriterContractBundle, AGENT_CONTRACTS, WRITER_EVENTS } from "./writer-contract";
export { buildPromptContract, DEFAULT_PROMPT_POLICY } from "./prompt-contract";
export { MODEL_PROVIDER_CONTRACTS } from "./model-contract";
export { ARTIFACT_CATALOG, createStubArtifact } from "./writer-artifacts";
export { runWriterPlatformStub, buildStubWriterInput } from "./writer-execution";
export { WRITER_PLATFORM_PHASE, AGENT_CHAIN_ORDER, AGENT_LABELS } from "./writer-platform.constants";

export type {
  WriterInput,
  WriterOutput,
  WriterContext,
  WriterExecution,
  WriterSession,
  WriterArtifact,
  WriterState,
  WriterEventName,
  AgentContract,
  WriterContractBundle,
  WriterPlatformOverview,
  WriterPlatformRunResult,
} from "../shared/types/writer-platform.types";
