// @ts-nocheck
import prisma from "../../../../lib/prisma";
import type { GenerationV2MetricsRecorder } from "../metrics/metrics.interface";

export const generationV2Metrics: GenerationV2MetricsRecorder = {
  async record(input) {
    await prisma.generationV2Metrics.create({
      data: {
        projectId: input.projectId,
        nodeId: input.nodeId,
        agentId: input.agentId,
        modelId: input.modelId,
        promptVersion: input.promptVersion,
        tokensIn: input.tokensIn ?? 0,
        tokensOut: input.tokensOut ?? 0,
        latencyMs: input.latencyMs ?? 0,
        retries: input.retries ?? 0,
        costUsd: input.costUsd ?? 0,
        errorText: input.errorText,
      },
    });
  },
};
