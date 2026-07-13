// @ts-nocheck
import prisma from "../../../lib/prisma";
import { logger } from "../../../lib/logger";
import { generationV2EventRepo, generationV2ProjectRepo } from "../shared/repositories/prisma.repositories";
import type { ProjectGenerationMemory } from "../generation-intelligence/generation-handler";
import type {
  ExecutionApiResponse,
  ExecutionRunResult,
  ExecutionState,
} from "../shared/types/execution.types";
import {
  buildExecutionDagView,
  buildInitialExecutionState,
  cancelExecutionState,
  orchestrateExecution,
  pauseExecutionState,
  resumeExecutionState,
} from "./generation-orchestrator";
import { validateExecutionDag } from "./execution-validator";

export interface ProjectExecutionMemory extends ProjectGenerationMemory {
  executionState?: ExecutionState;
}

async function readMemory(projectId: string): Promise<ProjectExecutionMemory> {
  const pm = await prisma.generationV2ProjectMemory.findUnique({ where: { projectId } });
  return (pm?.memoryJson ?? {}) as ProjectExecutionMemory;
}

async function persistExecutionState(state: ExecutionState): Promise<void> {
  const pm = await prisma.generationV2ProjectMemory.findUnique({ where: { projectId: state.projectId } });
  const existing = (pm?.memoryJson ?? {}) as Record<string, unknown>;

  await prisma.generationV2ProjectMemory.upsert({
    where: { projectId: state.projectId },
    create: {
      projectId: state.projectId,
      version: 1,
      memoryJson: { ...existing, executionState: state } as object,
    },
    update: {
      memoryJson: { ...existing, executionState: state } as object,
    },
  });

  const last = state.logs[state.logs.length - 1];
  if (last) {
    await prisma.generationV2Log.create({
      data: {
        projectId: state.projectId,
        step: `execution.${last.action}`,
        status: last.action === "TaskFailed" ? "warn" : "ok",
        message: last.taskId ? `[${last.taskId}] ${last.message}` : last.message,
      },
    });
  }
}

function ensureGenerationTasks(mem: ProjectExecutionMemory): void {
  if (!mem.generationTasks?.length) {
    throw new Error("Generation tasks missing — run generation intelligence (2C) first");
  }
}

export async function getOrInitExecutionState(projectId: string): Promise<ExecutionState> {
  const mem = await readMemory(projectId);
  ensureGenerationTasks(mem);

  if (mem.executionState?.tasks?.length) {
    return mem.executionState;
  }

  const state = buildInitialExecutionState(
    projectId,
    mem.generationTasks!,
    mem.generationDag ?? null,
    mem.generationMetrics ?? null
  );
  await persistExecutionState(state);
  return state;
}

function toApiResponse(state: ExecutionState): ExecutionApiResponse {
  return {
    status: state.control.status,
    progress: state.progress,
    tasks: state.tasks,
    dag: buildExecutionDagView(state.tasks, state.generationDag),
    metrics: state.metrics,
    logs: state.logs.slice(-100),
    control: state.control,
  };
}

export async function getExecutionResponse(projectId: string): Promise<ExecutionApiResponse> {
  const state = await getOrInitExecutionState(projectId);
  return toApiResponse(state);
}

export async function getExecutionDagResponse(projectId: string) {
  const state = await getOrInitExecutionState(projectId);
  return buildExecutionDagView(state.tasks, state.generationDag);
}

export async function getExecutionLogsResponse(projectId: string, limit = 200) {
  const state = await getOrInitExecutionState(projectId);
  return { logs: state.logs.slice(-limit), total: state.logs.length };
}

export async function getExecutionMetricsResponse(projectId: string) {
  const state = await getOrInitExecutionState(projectId);
  return state.metrics;
}

export async function runExecutionPhase2D(projectId: string): Promise<ExecutionRunResult> {
  const started = Date.now();
  await generationV2EventRepo.append(projectId, "ExecutionStarted", { phase: "2D" });

  const mem = await readMemory(projectId);
  ensureGenerationTasks(mem);

  let state =
    mem.executionState?.tasks?.length && mem.executionState.control.status !== "finished" && mem.executionState.control.status !== "cancelled"
      ? mem.executionState
      : buildInitialExecutionState(projectId, mem.generationTasks!, mem.generationDag ?? null, mem.generationMetrics ?? null);

  if (state.control.status === "finished" || state.control.status === "cancelled") {
    state = buildInitialExecutionState(projectId, mem.generationTasks!, mem.generationDag ?? null, mem.generationMetrics ?? null);
  }

  const resume = state.control.status === "paused";
  const result = await orchestrateExecution(state, { resume });
  state = result.state;
  await persistExecutionState(state);

  const workflow = await prisma.generationV2WorkflowInstance.findUnique({ where: { projectId } });
  if (workflow && state.control.status === "finished") {
    await prisma.generationV2WorkflowInstance.update({
      where: { id: workflow.id },
      data: {
        currentState: "writing",
        stateJson: {
          ...(typeof workflow.stateJson === "object" && workflow.stateJson ? workflow.stateJson : {}),
          checkpoint: "after.execution_orchestrator",
          completedNodes: {
            ...((workflow.stateJson as { completedNodes?: Record<string, unknown> })?.completedNodes ?? {}),
            "node.gen.execution": { status: "success", at: new Date().toISOString() },
          },
        },
      },
    });

    await prisma.generationV2Checkpoint.create({
      data: {
        workflowInstanceId: workflow.id,
        name: "after.execution_orchestrator",
        blobJson: {
          progress: state.progress,
          metrics: state.metrics,
        } as object,
      },
    });
  }

  if (state.control.status === "finished") {
    await generationV2ProjectRepo.updateStatus(projectId, "writing", 45);
  }

  await generationV2EventRepo.append(projectId, "ExecutionCompleted", {
    phase: "2D",
    status: state.control.status,
    durationMs: Date.now() - started,
    tasksCompleted: state.progress.tasksCompleted,
  });

  logger.info(
    `[gen-v2] execution 2D project=${projectId} status=${state.control.status} progress=${state.progress.percentComplete}%`
  );

  return result;
}

export async function pauseExecution(projectId: string): Promise<ExecutionApiResponse> {
  let state = await getOrInitExecutionState(projectId);
  state = pauseExecutionState(state);
  await persistExecutionState(state);
  return toApiResponse(state);
}

export async function resumeExecution(projectId: string): Promise<ExecutionRunResult> {
  let state = await getOrInitExecutionState(projectId);
  state = resumeExecutionState(state);
  await persistExecutionState(state);
  return runExecutionPhase2D(projectId);
}

export async function cancelExecution(projectId: string): Promise<ExecutionApiResponse> {
  let state = await getOrInitExecutionState(projectId);
  state = cancelExecutionState(state);
  await persistExecutionState(state);
  return toApiResponse(state);
}

export async function getExecutionValidationResponse(projectId: string) {
  const state = await getOrInitExecutionState(projectId);
  return state.validation ?? validateExecutionDag(state.tasks);
}
