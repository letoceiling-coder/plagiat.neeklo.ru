// @ts-nocheck
import type { GenerationV2Status } from "@prisma/client";

export interface ProjectMetaV2 {
  schemaVersion?: string;
  usage?: { tokensIn: number; tokensOut: number; costUsd: number };
  timing?: Record<string, number>;
}

export interface ProjectDetailV2 {
  id: string;
  topic: string;
  workType: string;
  status: GenerationV2Status;
  progress: number;
  pipelineVersion: string;
  workflowState: GenerationV2Status;
  researchCardVersion: number | null;
  outlineVersion: number | null;
  eventCursor: string | null;
  scoreAp: number | null;
  errorText: string | null;
  hasDocx: boolean;
  hasPdf: boolean;
  metricsSummary: {
    totalTokens: number;
    totalCostUsd: number;
    totalLatencyMs: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ProjectStatusV2 {
  id: string;
  status: GenerationV2Status;
  progress: number;
  workflowState: GenerationV2Status;
  pipelineVersion: string;
  scoreAp: number | null;
  errorText: string | null;
  hasDocx: boolean;
  hasPdf: boolean;
}

export interface CreateProjectV2Response {
  id: string;
  status: GenerationV2Status;
  pipelineVersion: string;
}
