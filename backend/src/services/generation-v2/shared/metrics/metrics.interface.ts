// @ts-nocheck
export interface GenerationV2MetricsRecorder {
  record(input: {
    projectId: string;
    nodeId?: string;
    agentId?: string;
    modelId?: string;
    promptVersion?: string;
    tokensIn?: number;
    tokensOut?: number;
    latencyMs?: number;
    retries?: number;
    costUsd?: number;
    errorText?: string;
  }): Promise<void>;
}
