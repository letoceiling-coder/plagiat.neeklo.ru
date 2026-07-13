// @ts-nocheck
import type {
  ExecutionRunResult,
  ExecutionState,
  ExecutionTaskRecord,
} from "../shared/types/execution.types";
import type { GenerationDAG, GenerationMetrics, GenerationTask } from "../shared/types/generation-intelligence.types";
import { EXECUTION_PHASE } from "./execution-constants";
import { applyEstimatedCostFrom2C } from "./cost-monitor";
import {
  buildExecutionDagView,
  buildMergeTasks,
  initSectionTasksFromGeneration,
} from "./execution-dag-engine";
import { ExecutionLog } from "./execution-log";
import { validateExecutionDag } from "./execution-validator";
import { notifyMergeReady } from "./merge-queue";
import { refreshMetrics } from "./metrics-collector";
import { refreshProgress } from "./progress-engine";
import { scheduleRetry } from "./retry-queue";
import { successStateForKind, transitionTask } from "./execution-state-machine";
import {
  hasCriticalFailure,
  hasPendingRetry,
  isExecutionComplete,
  pickTasksToRun,
  promoteRetries,
  queueAllCreatedTasks,
  refreshTaskReadiness,
} from "./task-scheduler";
import { workerPool } from "./worker-pool";

const activeRuns = new Map<string, { abort: boolean }>();

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export function buildInitialExecutionState(
  projectId: string,
  generationTasks: GenerationTask[],
  generationDag: GenerationDAG | null,
  genMetrics: GenerationMetrics | null
): ExecutionState {
  const sectionTasks = initSectionTasksFromGeneration(generationTasks);
  const mergeTasks = buildMergeTasks(sectionTasks);
  const tasks = [...sectionTasks, ...mergeTasks];
  queueAllCreatedTasks(tasks);

  const validation = validateExecutionDag(tasks);
  const now = new Date().toISOString();

  const state: ExecutionState = {
    projectId,
    control: {
      status: "idle",
      pausedAt: null,
      cancelledAt: null,
      startedAt: null,
      finishedAt: null,
    },
    tasks,
    generationDag,
    progress: {
      percentComplete: 0,
      tasksCompleted: 0,
      tasksRunning: 0,
      tasksQueued: tasks.length,
      tasksFailed: 0,
      tasksTotal: tasks.length,
      etaMs: tasks.reduce((s, t) => s + t.estimatedTimeMs, 0),
      criticalPathMs: generationDag?.criticalPathMs ?? 0,
    },
    metrics: {
      taskCount: tasks.length,
      avgRunTimeMs: 0,
      avgQueueTimeMs: 0,
      maxQueueTimeMs: 0,
      criticalPathMs: generationDag?.criticalPathMs ?? 0,
      retryCount: 0,
      failureRate: 0,
      parallelism: workerPool.parallelism,
      estimatedCostUsd: genMetrics?.totalEstimatedCostUsd ?? 0,
      sectionTasks: sectionTasks.length,
      mergeTasks: mergeTasks.length,
      phase: EXECUTION_PHASE,
    },
    logs: [],
    validation,
    phase: EXECUTION_PHASE,
    updatedAt: now,
  };

  applyEstimatedCostFrom2C(state, genMetrics);
  refreshProgress(state);
  refreshMetrics(state);
  return state;
}

function getWorkflowStatus(state: ExecutionState): ExecutionState["control"]["status"] {
  return state.control.status;
}

async function runSingleTask(
  state: ExecutionState,
  task: ExecutionTaskRecord,
  log: ExecutionLog
): Promise<void> {
  if (getWorkflowStatus(state) === "paused" || getWorkflowStatus(state) === "cancelled") return;

  task.state = transitionTask("Ready", "Running");
  task.startedAt = new Date().toISOString();
  if (task.queuedAt) {
    task.queueTimeMs = Date.now() - new Date(task.queuedAt).getTime();
  }

  log.append({ action: "TaskStarted", taskId: task.id, message: `${task.label} started (stub)` });

  if (task.kind !== "section") notifyMergeReady(task, (e) => log.append(e));

  const result = await workerPool.executeStub(task);

  if (getWorkflowStatus(state) === "cancelled") {
    task.state = "Cancelled";
    return;
  }

  if (!result.ok) {
    task.state = transitionTask("Running", "Failed");
    task.error = result.error ?? "Stub failure";
    log.append({
      action: "TaskFailed",
      taskId: task.id,
      message: task.error,
    });

    const retry = scheduleRetry(task, task.error, (e) => log.append(e));
    if (!retry) {
      state.control.status = task.kind === "section" ? "failed" : state.control.status;
    }
    return;
  }

  task.finishedAt = new Date().toISOString();
  task.runTimeMs = result.result?.durationMs ?? 0;
  task.stubResult = result.result ?? null;
  task.state = transitionTask("Running", successStateForKind(task.kind));

  log.append({
    action: task.kind === "section" ? "TaskFinished" : "Merge",
    taskId: task.id,
    message: `${task.label} ${task.kind === "section" ? "completed" : "merged"} (stub)`,
    meta: { durationMs: task.runTimeMs },
  });
}

export async function runExecutionLoop(state: ExecutionState): Promise<ExecutionState> {
  const validation = validateExecutionDag(state.tasks);
  state.validation = validation;
  if (!validation.ok) {
    state.control.status = "failed";
    return state;
  }

  const log = ExecutionLog.fromArray(state.logs);
  state.control.status = "running";
  state.control.startedAt = state.control.startedAt ?? new Date().toISOString();

  log.append({ action: "ExecutionStarted", taskId: null, message: "Execution orchestrator started (stub)" });

  const runToken = { abort: false };
  activeRuns.set(state.projectId, runToken);
  let peakParallelism = 0;

  try {
    while (!runToken.abort) {
      const wfStatus = getWorkflowStatus(state);
      if (wfStatus === "paused") break;
      if (wfStatus === "cancelled") break;

      promoteRetries(state);
      refreshTaskReadiness(state.tasks);

      if (hasCriticalFailure(state)) {
        state.control.status = "failed";
        break;
      }

      if (isExecutionComplete(state)) {
        state.control.status = "finished";
        state.control.finishedAt = new Date().toISOString();
        break;
      }

      const batch = pickTasksToRun(state);
      if (batch.length === 0) {
        if (hasPendingRetry(state)) {
          await sleep(50);
          continue;
        }
        if (isExecutionComplete(state)) {
          state.control.status = "finished";
          state.control.finishedAt = new Date().toISOString();
          break;
        }
        await sleep(20);
        continue;
      }

      peakParallelism = Math.max(
        peakParallelism,
        state.tasks.filter((t) => t.state === "Running").length + batch.length
      );

      await Promise.all(batch.map((t) => runSingleTask(state, t, log)));

      refreshProgress(state);
      refreshMetrics(state);
      state.updatedAt = new Date().toISOString();
    }
  } finally {
    activeRuns.delete(state.projectId);
    state.logs = log.toArray();
    refreshProgress(state);
    refreshMetrics(state);
    state.metrics.parallelism = Math.max(state.metrics.parallelism, peakParallelism, workerPool.parallelism);

    if (state.control.status === "finished") {
      log.append({ action: "ExecutionFinished", taskId: null, message: "Execution finished (stub)" });
      state.logs = log.toArray();
    }
  }

  return state;
}

export function pauseExecutionState(state: ExecutionState): ExecutionState {
  if (state.control.status !== "running") return state;
  state.control.status = "paused";
  state.control.pausedAt = new Date().toISOString();
  const log = ExecutionLog.fromArray(state.logs);
  log.append({ action: "Pause", taskId: null, message: "Execution paused" });
  state.logs = log.toArray();
  state.updatedAt = new Date().toISOString();
  const token = activeRuns.get(state.projectId);
  if (token) token.abort = true;
  return state;
}

export function resumeExecutionState(state: ExecutionState): ExecutionState {
  if (state.control.status !== "paused") return state;
  state.control.status = "running";
  state.control.pausedAt = null;
  const log = ExecutionLog.fromArray(state.logs);
  log.append({ action: "Resume", taskId: null, message: "Execution resumed" });
  state.logs = log.toArray();
  state.updatedAt = new Date().toISOString();
  return state;
}

export function cancelExecutionState(state: ExecutionState): ExecutionState {
  state.control.status = "cancelled";
  state.control.cancelledAt = new Date().toISOString();
  for (const t of state.tasks) {
    if (!["Completed", "Merged", "Finished", "Cancelled"].includes(t.state)) {
      t.state = "Cancelled";
    }
  }
  const log = ExecutionLog.fromArray(state.logs);
  log.append({ action: "Cancel", taskId: null, message: "Execution cancelled" });
  state.logs = log.toArray();
  state.updatedAt = new Date().toISOString();
  const token = activeRuns.get(state.projectId);
  if (token) token.abort = true;
  return state;
}

export async function orchestrateExecution(
  state: ExecutionState,
  options?: { resume?: boolean }
): Promise<ExecutionRunResult> {
  if (options?.resume && state.control.status === "paused") {
    state = resumeExecutionState(state);
  } else if (state.control.status === "idle" || state.control.status === "cancelled" || state.control.status === "finished") {
    queueAllCreatedTasks(state.tasks.filter((t) => t.state === "Created"));
    refreshTaskReadiness(state.tasks);
  }

  const validation = validateExecutionDag(state.tasks);
  state.validation = validation;
  if (!validation.ok) {
    return { state, validation };
  }

  const finalState = await runExecutionLoop(state);
  return {
    state: finalState,
    validation: finalState.validation ?? validation,
  };
}

export { buildExecutionDagView };
