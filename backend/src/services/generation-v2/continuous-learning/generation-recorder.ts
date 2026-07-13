// @ts-nocheck
import prisma from "../../../lib/prisma";
import { env } from "../../../config/env";
import { getWriterClaudeModel } from "../writer-mvp/writer-production.config";
import { WRITER_VERSION_TAG } from "../writer-quality/writer-quality.constants";
import type { PipelineRunState } from "../shared/types/pipeline.types";
import type { GenerationLearningRecord } from "../shared/types/continuous-learning.types";
import { DEFAULT_PROMPT_TAG } from "./continuous-learning.constants";
import { getAbAssignment, saveLearningRecord } from "./learning-store";
import { refreshKnowledgeBase } from "./knowledge-base";
import { recordExperimentOutcome } from "./ab-testing";

function compositeScore(input: {
  qualityScore: number | null;
  antiplagiatScore: number | null;
  costUsd: number;
  latencyMs: number;
  sourcesCount: number;
}): number {
  const quality = input.qualityScore ?? 85;
  const ap = input.antiplagiatScore ?? 80;
  const costPenalty = Math.min(10, input.costUsd * 5);
  const latencyPenalty = Math.min(10, input.latencyMs / 60_000);
  const sourceBonus = Math.min(5, input.sourcesCount / 10);
  return Math.round((quality * 0.45 + ap * 0.35 + sourceBonus * 2 - costPenalty - latencyPenalty) * 10) / 10;
}

export async function buildLearningRecord(
  projectId: string,
  pipeline: PipelineRunState
): Promise<GenerationLearningRecord> {
  const [project, sourcesCount, claimsCount, evidenceCount, agentMetrics] = await Promise.all([
    prisma.generationV2Project.findUnique({ where: { id: projectId } }),
    prisma.generationV2Source.count({ where: { projectId } }),
    prisma.generationV2Claim.count({ where: { projectId } }),
    prisma.generationV2EvidencePack.count({ where: { projectId } }),
    prisma.generationV2Metrics.findMany({
      where: { projectId },
      select: { modelId: true, promptVersion: true, costUsd: true, latencyMs: true },
    }),
  ]);

  const modelsUsed = [...new Set(agentMetrics.map((m) => m.modelId).filter(Boolean) as string[])];
  const promptVersions = [...new Set(agentMetrics.map((m) => m.promptVersion).filter(Boolean) as string[])];
  const ab = getAbAssignment(projectId);

  const record: GenerationLearningRecord = {
    id: `learn-${projectId}`,
    projectId,
    topic: pipeline.topic,
    recordedAt: new Date().toISOString(),
    prompt: {
      version: promptVersions[0] ?? WRITER_VERSION_TAG ?? DEFAULT_PROMPT_TAG,
      tag: WRITER_VERSION_TAG ?? DEFAULT_PROMPT_TAG,
      experimentId: ab?.experimentId,
      variant: ab?.variant,
    },
    model: {
      writerModel: getWriterClaudeModel(),
      primaryModel: env.openrouterModel,
      modelsUsed: modelsUsed.length ? modelsUsed : [getWriterClaudeModel(), env.openrouterModel],
    },
    costUsd: Math.round((pipeline.metrics.totalCostUsd || 0) * 10000) / 10000,
    latencyMs: pipeline.metrics.totalElapsedMs,
    sourcesCount,
    claimsCount,
    evidenceCount,
    qualityScore: pipeline.metrics.qualityScore,
    antiplagiatScore: project?.scoreAp ?? null,
    userFeedback: null,
    compositeScore: 0,
    inKnowledgeBase: false,
  };

  record.compositeScore = compositeScore(record);
  return record;
}

export async function recordGenerationLearning(projectId: string, pipeline: PipelineRunState): Promise<GenerationLearningRecord> {
  const record = await buildLearningRecord(projectId, pipeline);

  await prisma.generationV2QualityReport.upsert({
    where: { projectId },
    create: {
      projectId,
      passed: (record.qualityScore ?? 0) >= 80,
      ruleVersion: "5A-continuous-learning",
      reportJson: record as object,
    },
    update: {
      passed: (record.qualityScore ?? 0) >= 80,
      reportJson: record as object,
    },
  });

  await prisma.generationV2StatisticsRun.create({
    data: {
      projectId,
      inputJson: { topic: record.topic, prompt: record.prompt, model: record.model },
      resultsJson: {
        costUsd: record.costUsd,
        latencyMs: record.latencyMs,
        qualityScore: record.qualityScore,
        antiplagiatScore: record.antiplagiatScore,
        compositeScore: record.compositeScore,
      },
      tablesJson: {
        sourcesCount: record.sourcesCount,
        claimsCount: record.claimsCount,
        evidenceCount: record.evidenceCount,
      },
    },
  });

  await prisma.generationV2Log.create({
    data: {
      projectId,
      step: "continuous_learning",
      status: "recorded",
      message: `composite=${record.compositeScore} cost=$${record.costUsd}`,
    },
  });

  saveLearningRecord(record);
  refreshKnowledgeBase();

  if (record.prompt.experimentId && record.prompt.variant) {
    recordExperimentOutcome(record.prompt.experimentId, record.prompt.variant, record.compositeScore);
  }

  return record;
}
