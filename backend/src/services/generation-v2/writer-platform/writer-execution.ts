// @ts-nocheck
import type {
  AgentExecutionStub,
  WriterExecution,
  WriterInput,
  WriterLogEntry,
  WriterMetadata,
  WriterPlatformRunResult,
  WriterSession,
} from "../shared/types/writer-platform.types";
import type { AgentId } from "../shared/types/writer-platform.types";
import { createStubArtifact } from "./writer-artifacts";
import { buildWriterContext } from "./writer-context";
import { buildWriterCostStub } from "./writer-cost-policy";
import { buildStubWriterQuality, buildStubWriterStatistics } from "./writer-metrics";
import { buildPromptContract } from "./prompt-contract";
import { AGENT_CHAIN_ORDER, AGENT_CHAIN_VERSION, PROMPT_VERSION_STUB, STUB_AGENT_DELAY_MS, WRITER_PLATFORM_PHASE } from "./writer-platform.constants";
import { createWriterEvent } from "./writer-events";
import { createWriterSession, updateSessionState } from "./writer-session";
import { transitionWriterState } from "./writer-state-machine";
import { validateAgentStubOutput } from "./writer-validation";
import { shouldTriggerRevision, revisionTargetAgent } from "./quality-feedback-loop";

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

let logSeq = 0;

function log(agentId: AgentId | "platform", message: string, level: WriterLogEntry["level"] = "info"): WriterLogEntry {
  logSeq += 1;
  return {
    id: `wlog-${Date.now()}-${logSeq}`,
    at: new Date().toISOString(),
    level,
    agentId,
    message,
  };
}

/** Stub execution — state transitions + artifacts, no LLM / no text. */
export async function runWriterPlatformStub(input: WriterInput): Promise<WriterPlatformRunResult> {
  const started = Date.now();
  let session = createWriterSession(input.projectId, input.taskId);
  const events = [createWriterEvent("WriterStarted", session.id, "writer")];
  const logs: WriterLogEntry[] = [log("platform", "Writer platform stub run started")];

  let state = transitionWriterState("Idle", "Preparing");
  session = updateSessionState(session, state, null);

  buildWriterContext({
    projectId: input.projectId,
    taskId: input.taskId,
    sessionId: session.id,
    topic: "stub-topic",
    sectionTitle: `Section ch${input.chapterNum}`,
    chapterNum: input.chapterNum,
    writingPackageRef: input.writingPackageRef,
  });

  buildPromptContract(`Section ch${input.chapterNum}`, input.chapterNum, "stub-topic");

  state = transitionWriterState(state, "Running");
  events.push(createWriterEvent("WriterStarted", session.id, "writer"));

  const agents: AgentExecutionStub[] = [];
  const artifacts = [];
  let revisionCycle = 0;

  runChain: while (true) {
    for (const agentId of AGENT_CHAIN_ORDER) {
      await sleep(STUB_AGENT_DELAY_MS);
      const score = 88 + Math.floor(Math.random() * 10);
      const validationIssues = validateAgentStubOutput(score);
      const artifact = createStubArtifact(agentId, session.id, input.taskId, score);
      artifacts.push(artifact);

      agents.push({
        agentId,
        state: validationIssues.length ? "failed" : "passed",
        startedAt: new Date().toISOString(),
        finishedAt: new Date().toISOString(),
        artifactId: artifact.id,
        metrics: { durationMs: STUB_AGENT_DELAY_MS, validationScore: score, retryCount: revisionCycle },
        validationOk: validationIssues.length === 0,
      });

      logs.push(log(agentId, `${agentId} stub completed score=${score}`));

      if (agentId === "reviewer") {
        state = transitionWriterState(state, "Review");
        events.push(createWriterEvent("ReviewStarted", session.id, "reviewer"));
        events.push(createWriterEvent("ReviewCompleted", session.id, "reviewer"));
      }

      if (agentId === "quality_gate") {
        state = transitionWriterState(state, "Validation");
        events.push(createWriterEvent("ValidationStarted", session.id, "quality_gate"));
        const quality = buildStubWriterQuality({ quality_gate: score });
        if (!quality.qualityGatePassed && shouldTriggerRevision(revisionCycle, false)) {
          revisionCycle += 1;
          events.push(createWriterEvent("QualityFailed", session.id, "quality_gate"));
          events.push(createWriterEvent("RetryRequested", session.id, revisionTargetAgent()));
          state = transitionWriterState(state, "Rejected");
          state = transitionWriterState(state, "Revision");
          state = transitionWriterState(state, "Retry");
          events.push(createWriterEvent("RetryFinished", session.id, "writer", { cycle: revisionCycle }));
          state = transitionWriterState(state, "Running");
          continue runChain;
        }
        events.push(createWriterEvent("ValidationCompleted", session.id, "quality_gate"));
        events.push(createWriterEvent("QualityPassed", session.id, "quality_gate"));
        state = transitionWriterState(state, "Approved");
      }
    }
    break;
  }

  events.push(createWriterEvent("WriterCompleted", session.id, "writer"));
  logs.push(log("platform", "Writer platform stub run finished"));

  const metadata: WriterMetadata = {
    sessionId: session.id,
    agentChainVersion: AGENT_CHAIN_VERSION,
    promptVersion: PROMPT_VERSION_STUB,
    modelSlot: input.targetModelSlot,
    startedAt: new Date(started).toISOString(),
    finishedAt: new Date().toISOString(),
    phase: WRITER_PLATFORM_PHASE,
  };

  const execution: WriterExecution = {
    sessionId: session.id,
    taskId: input.taskId,
    projectId: input.projectId,
    state,
    currentAgent: null,
    agents,
    artifacts,
    events,
    logs,
    quality: buildStubWriterQuality({}),
    cost: buildWriterCostStub(),
    statistics: buildStubWriterStatistics(agents.length, revisionCycle, Date.now() - started),
    metadata,
    phase: WRITER_PLATFORM_PHASE,
  };

  session = updateSessionState(session, state, execution);

  return {
    ok: true,
    session,
    execution,
    message: "Stub run complete — architecture only, no text generated",
  };
}

export function buildStubWriterInput(projectId: string, taskId: string): WriterInput {
  return {
    taskId,
    projectId,
    sectionId: `sec-${taskId}`,
    chapterNum: 1,
    writingPackageRef: `wp-${taskId}`,
    generationTaskRef: taskId,
    targetModelSlot: "writer-slot",
    promptVersion: PROMPT_VERSION_STUB,
    tokenBudgetCap: 8000,
    expectedLengthWords: 1200,
    phase: WRITER_PLATFORM_PHASE,
  };
}
