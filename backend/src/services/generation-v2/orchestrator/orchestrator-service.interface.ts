// @ts-nocheck
export interface GenerationV2OrchestratorService {
  startProject(input: {
    sessionToken: string;
    topic: string;
    workType?: string;
    targetPages?: number;
    domain?: string;
  }): Promise<{ id: string; status: string; pipelineVersion: string }>;
}
