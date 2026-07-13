// @ts-nocheck
import type { GenerationV2Status } from "@prisma/client";

export interface WorkflowDefinition {
  id: string;
  version: string;
  nodes: WorkflowNodeDefinition[];
  edges: WorkflowEdge[];
}

export interface WorkflowNodeDefinition {
  id: string;
  type: string;
  label: string;
  retryPolicy?: { maxAttempts: number; backoffMs: number };
}

export interface WorkflowEdge {
  from: string;
  to: string;
  condition?: string;
}

export interface WorkflowContext {
  projectId: string;
  workflowInstanceId: string;
  currentState: GenerationV2Status;
  stateJson: Record<string, unknown>;
}

export interface WorkflowEventPayload {
  id: string;
  status: string;
  progress: number;
  workflowState: string;
  lastEvent: { type: string; payload: unknown; at: string } | null;
  scoreAp: number | null;
  errorText: string | null;
  hasDocx: boolean;
  hasPdf: boolean;
  usage: { tokensIn: number; tokensOut: number; costUsd: number };
  timing: Record<string, number>;
}

export interface CheckpointBlob {
  name: string;
  state: GenerationV2Status;
  stateJson: Record<string, unknown>;
  createdAt: string;
}

export interface NodeExecutionResult {
  nodeId: string;
  status: "pending" | "running" | "completed" | "failed" | "skipped";
  outputJson?: Record<string, unknown>;
  metricsJson?: Record<string, unknown>;
}
