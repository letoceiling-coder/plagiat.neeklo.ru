// @ts-nocheck
/** Phase 2D — Generation execution orchestrator types (stub only, no LLM). */

import type { GenerationDAG, GenerationTask } from "./generation-intelligence.types";

export type TaskExecutionState =
  | "Created"
  | "Queued"
  | "WaitingDependencies"
  | "Ready"
  | "Running"
  | "Completed"
  | "Failed"
  | "Retrying"
  | "Cancelled"
  | "Merged"
  | "Finished";

export type ExecutionWorkflowStatus = "idle" | "running" | "paused" | "cancelled" | "finished" | "failed";

export type ExecutionTaskKind = "section" | "chapter_merge" | "project_merge";

export interface StubResult {
  ok: boolean;
  stubId: string;
  modelId: string;
  durationMs: number;
  bytesOut: number;
  message: string;
}

export interface ExecutionTaskRecord {
  id: string;
  kind: ExecutionTaskKind;
  generationTaskId: string | null;
  chapterNum: number | null;
  label: string;
  state: TaskExecutionState;
  dependencies: string[];
  priority: number;
  parallelGroup: number;
  targetModel: string;
  estimatedCostUsd: number;
  estimatedTimeMs: number;
  retryCount: number;
  maxRetries: number;
  retryPolicyBackoffMs: number;
  queuedAt: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  queueTimeMs: number | null;
  runTimeMs: number | null;
  stubResult: StubResult | null;
  error: string | null;
  nextRetryAt: string | null;
  sourceTask: GenerationTask | null;
}

export interface ExecutionControl {
  status: ExecutionWorkflowStatus;
  pausedAt: string | null;
  cancelledAt: string | null;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface ExecutionProgress {
  percentComplete: number;
  tasksCompleted: number;
  tasksRunning: number;
  tasksQueued: number;
  tasksFailed: number;
  tasksTotal: number;
  etaMs: number;
  criticalPathMs: number;
}

export interface ExecutionLogEntry {
  id: string;
  at: string;
  action:
    | "TaskStarted"
    | "TaskFinished"
    | "TaskFailed"
    | "Retry"
    | "Merge"
    | "Cancel"
    | "Resume"
    | "Pause"
    | "ExecutionStarted"
    | "ExecutionFinished";
  taskId: string | null;
  message: string;
  meta?: Record<string, unknown>;
}

export interface ExecutionMetrics {
  taskCount: number;
  avgRunTimeMs: number;
  avgQueueTimeMs: number;
  maxQueueTimeMs: number;
  criticalPathMs: number;
  retryCount: number;
  failureRate: number;
  parallelism: number;
  estimatedCostUsd: number;
  sectionTasks: number;
  mergeTasks: number;
  phase: "2D";
}

export interface ExecutionDagView {
  nodes: Array<{
    id: string;
    taskId: string;
    label: string;
    kind: ExecutionTaskKind;
    state: TaskExecutionState;
    parallelGroup: number;
  }>;
  edges: Array<{ from: string; to: string; kind: string }>;
  parallelWaves: number;
  criticalPathMs: number;
}

export interface ExecutionValidationIssue {
  code: string;
  message: string;
  severity: "error" | "warning";
}

export interface ExecutionValidationReport {
  ok: boolean;
  errors: ExecutionValidationIssue[];
  warnings: ExecutionValidationIssue[];
  checkedAt: string;
}

export interface ExecutionState {
  projectId: string;
  control: ExecutionControl;
  tasks: ExecutionTaskRecord[];
  generationDag: GenerationDAG | null;
  progress: ExecutionProgress;
  metrics: ExecutionMetrics;
  logs: ExecutionLogEntry[];
  validation: ExecutionValidationReport | null;
  phase: "2D";
  updatedAt: string;
}

export interface ExecutionApiResponse {
  status: ExecutionWorkflowStatus;
  progress: ExecutionProgress;
  tasks: ExecutionTaskRecord[];
  dag: ExecutionDagView | null;
  metrics: ExecutionMetrics;
  logs: ExecutionLogEntry[];
  control: ExecutionControl;
}

export interface ExecutionRunResult {
  state: ExecutionState;
  validation: ExecutionValidationReport;
}
