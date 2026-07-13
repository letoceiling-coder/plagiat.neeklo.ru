// @ts-nocheck
import prisma from "../../../lib/prisma";
import { logger } from "../../../lib/logger";
import { generationV2EventRepo } from "../shared/repositories/prisma.repositories";
import type {
  WriterPlatformMetrics,
  WriterPlatformOverview,
  WriterPlatformRunResult,
} from "../shared/types/writer-platform.types";
import { MULTI_AGENT_CHAIN, describeChain } from "./multi-agent-chain";
import { QUALITY_FEEDBACK_LOOP } from "./quality-feedback-loop";
import { buildWriterContractBundle } from "./writer-contract";
import { WRITER_EVENT_CATALOG } from "./writer-events";
import { buildPlatformMetrics } from "./writer-metrics";
import { writerRegistry } from "./writer-registry";
import { WRITER_STATE_MACHINE } from "./writer-state-machine";
import { validateWriterPlatformArchitecture } from "./writer-validation";
import { buildStubWriterInput, runWriterPlatformStub } from "./writer-execution";
import { WRITER_PLATFORM_PHASE } from "./writer-platform.constants";
import { ARTIFACT_CATALOG } from "./writer-artifacts";

export interface ProjectWriterPlatformMemory {
  writerPlatformSession?: WriterPlatformRunResult["session"];
  writerPlatformLastRun?: WriterPlatformRunResult;
}

async function readMemory(projectId: string): Promise<ProjectWriterPlatformMemory> {
  const pm = await prisma.generationV2ProjectMemory.findUnique({ where: { projectId } });
  return (pm?.memoryJson ?? {}) as ProjectWriterPlatformMemory;
}

async function persistRun(projectId: string, result: WriterPlatformRunResult) {
  const pm = await prisma.generationV2ProjectMemory.findUnique({ where: { projectId } });
  const existing = (pm?.memoryJson ?? {}) as Record<string, unknown>;
  await prisma.generationV2ProjectMemory.upsert({
    where: { projectId },
    create: {
      projectId,
      version: 1,
      memoryJson: {
        ...existing,
        writerPlatformSession: result.session,
        writerPlatformLastRun: result,
      } as object,
    },
    update: {
      memoryJson: {
        ...existing,
        writerPlatformSession: result.session,
        writerPlatformLastRun: result,
      } as object,
    },
  });
}

export function getWriterPlatformOverview(): WriterPlatformOverview {
  return {
    phase: WRITER_PLATFORM_PHASE,
    status: "architecture_only",
    chain: MULTI_AGENT_CHAIN,
    qualityLoop: QUALITY_FEEDBACK_LOOP,
    agentCount: writerRegistry.count(),
    llmEnabled: false,
    textGenerationEnabled: false,
  };
}

export function getWriterPlatformContracts() {
  return buildWriterContractBundle();
}

export function getWriterPlatformAgents() {
  return {
    chain: describeChain(),
    contracts: writerRegistry.listAgents(),
  };
}

export function getWriterPlatformStateMachine() {
  return WRITER_STATE_MACHINE;
}

export function getWriterPlatformEvents() {
  return { events: WRITER_EVENT_CATALOG, catalog: WRITER_EVENT_CATALOG };
}

export function getWriterPlatformMetricsStub(): WriterPlatformMetrics {
  return buildPlatformMetrics(0, AGENT_STUB_AVG_MS);
}

const AGENT_STUB_AVG_MS = 15 * 9;

export async function getWriterPlatformResponse(projectId?: string) {
  const overview = getWriterPlatformOverview();
  const validation = validateWriterPlatformArchitecture();
  let lastRun = null;
  if (projectId) {
    const mem = await readMemory(projectId);
    lastRun = mem.writerPlatformLastRun ?? null;
  }
  return {
    ...overview,
    validation,
    artifacts: ARTIFACT_CATALOG,
    lastRun,
  };
}

export async function runWriterPlatformPhase2E(projectId: string, taskId?: string): Promise<WriterPlatformRunResult> {
  const mem = await readMemory(projectId);
  const tid = taskId ?? mem.writerPlatformSession?.taskId ?? `task-stub-${projectId.slice(0, 8)}`;
  const input = buildStubWriterInput(projectId, tid);

  await generationV2EventRepo.append(projectId, "WriterPlatformRunStarted", { phase: "2E", taskId: tid });
  const result = await runWriterPlatformStub(input);
  await persistRun(projectId, result);
  await generationV2EventRepo.append(projectId, "WriterPlatformRunCompleted", {
    phase: "2E",
    sessionId: result.session.id,
    state: result.session.state,
  });

  logger.info(`[gen-v2] writer platform 2E stub run project=${projectId} session=${result.session.id}`);
  return result;
}
