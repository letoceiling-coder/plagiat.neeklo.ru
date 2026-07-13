// @ts-nocheck
import { Router } from "express";
import rateLimit from "express-rate-limit";
import crypto from "crypto";
import { env } from "../config/env";
import { createProjectV2Schema, projectIdParamSchema, pipelineRunSchema } from "../services/generation-v2/shared/dto/api.dto";
import { updateResearchCardSchema } from "../services/generation-v2/shared/dto/research.dto";
import { generationV2Orchestrator } from "../services/generation-v2/orchestrator";
import {
  approveResearchCard,
  getResearchCardResponse,
  updateResearchCard,
} from "../services/generation-v2/research/research-subgraph";
import { getSourcesListResponse } from "../services/generation-v2/research/source-discovery/discovery-handler";
import {
  getVerificationListResponse,
  patchSourceUserFlags,
  runSourceVerificationPhase1B2,
} from "../services/generation-v2/research/source-verification";
import { patchSourceFlagsSchema, sourceIdParamSchema } from "../services/generation-v2/shared/dto/verification.dto";
import {
  getKnowledgeDetailResponse,
  getKnowledgeGraphResponse,
  getKnowledgeListResponse,
  getKnowledgeMetricsResponse,
  getKnowledgeNormalizationResponse,
  getKnowledgeValidationResponse,
  runKnowledgeExtractionPhase1C1,
  runKnowledgeNormalizationPhase1C2,
  getEvidencePackDetail,
  getEvidencePackListResponse,
  getEvidencePackMetricsResponse,
  getEvidenceValidationResponse,
  runEvidencePacksPhase1C3,
} from "../services/generation-v2/knowledge";
import {
  getResearchReadinessMetricsResponse,
  getResearchReadinessReportResponse,
  getResearchReadinessResponse,
  runResearchReadinessPhase1C4,
} from "../services/generation-v2/research/readiness";
import {
  approvePlanningOutline,
  getPlanningMetricsResponse,
  getPlanningResponse,
  getPlanningValidationResponse,
  runPlanningPhase2A,
} from "../services/generation-v2/planner";
import {
  getChapterWritingPackage,
  getWritingMetricsResponse,
  getWritingReadinessResponse,
  getWritingResponse,
  getWritingValidationResponse,
  runWritingPreparationPhase2B,
} from "../services/generation-v2/writing";
import {
  getGenerationMetricsResponse,
  getGenerationResponse,
  getGenerationValidationResponse,
  runGenerationIntelligencePhase2C,
} from "../services/generation-v2/generation-intelligence";
import {
  cancelExecution,
  getExecutionDagResponse,
  getExecutionLogsResponse,
  getExecutionMetricsResponse,
  getExecutionResponse,
  pauseExecution,
  resumeExecution,
  runExecutionPhase2D,
} from "../services/generation-v2/execution";
import {
  getWriterPlatformAgents,
  getWriterPlatformContracts,
  getWriterPlatformEvents,
  getWriterPlatformMetricsStub,
  getWriterPlatformOverview,
  getWriterPlatformResponse,
  getWriterPlatformStateMachine,
  runWriterPlatformPhase2E,
} from "../services/generation-v2/writer-platform";
import {
  getRuntimeCapabilitiesResponse,
  getRuntimeHealthResponse,
  getRuntimeMetricsResponse,
  getRuntimeModelsResponse,
  getRuntimeProvidersResponse,
  getRuntimeResponse,
  postRuntimeTest,
} from "../services/generation-v2/llm-runtime/llm-runtime-handler";
import {
  getWriterMvpMetricsResponse,
  getWriterMvpPreviewResponse,
  getWriterMvpResultResponse,
  runWriterMvpPhase3A,
} from "../services/generation-v2/writer-mvp";
import {
  buildQualityReport,
  getWriterQualityBenchmarksResponse,
  getWriterQualityOverview,
  runWriterQualityBenchmark,
} from "../services/generation-v2/writer-quality";
import {
  runEndToEndPipeline,
  getPipelineProgressResponse,
  getPipelineDocumentResponse,
} from "../services/generation-v2/pipeline";
import {
  scheduleLearningRecord,
  runEndToEndPipelineWithLearning,
  getContinuousLearningOverview,
  getContinuousLearningDashboards,
  getKnowledgeBaseResponse,
  getLearningRecordResponse,
  submitUserFeedback,
  createExperiment,
  listExperimentsResponse,
  assignExperimentVariant,
  backfillLearningRecord,
  getRegressionDashboard,
  getPromptRanking,
  getModelRanking,
  getSourceRanking,
  getTopicStatistics,
} from "../services/generation-v2/continuous-learning";
import {
  getAdaptiveOptimizationOverview,
  getAdaptiveOptimizationDashboard,
  getAdaptiveOptimizationHistory,
  getAdaptiveOptimizationCandidates,
  getAdaptiveOptimizationSimulations,
  getAdaptiveOptimizationConfigVersions,
  runOptimizationCycle,
  getDecisionEngineReport,
  approveOptimizationCandidate,
  rejectOptimizationCandidate,
  rollbackOptimization,
  getSimulationReport,
} from "../services/generation-v2/adaptive-optimization";
import {
  getProductionValidationOverviewResponse,
  getProductionValidationAudit,
  getProductionReadinessReportResponse,
  getBottleneckAnalysisResponse,
  getFailureReportResponse,
  getCostReportResponse,
  getQualityReportResponse,
  getPerformanceReportResponse,
  runProductionValidation,
  getRegressionDashboard,
  getCostDashboard,
  getLatencyDashboard,
  getQualityDashboard,
} from "../services/generation-v2/production-validation";
import { generationV2ProjectRepo, generationV2EventRepo, generationV2WorkflowRepo } from "../services/generation-v2/shared/repositories/prisma.repositories";
import { PIPELINE_VERSION } from "../services/generation-v2/shared/constants";
import { workflowEvents } from "../services/generation-v2/workflow/workflow-events";
import type { ProjectDetailV2, ProjectStatusV2 } from "../services/generation-v2/shared/types";

const router = Router();

const startLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: env.genStartRateLimit,
  message: { error: "Слишком много запросов. Попробуйте позже." },
});

function sessionToken(req: { headers: { cookie?: string } }, res: { cookie: (n: string, v: string, o: object) => void }) {
  const match = req.headers.cookie?.match(/gen_session=([^;]+)/);
  if (match) return match[1];
  const token = crypto.randomBytes(24).toString("hex");
  res.cookie("gen_session", token, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 7 * 24 * 3600 * 1000,
  });
  return token;
}

function toProjectDetail(p: NonNullable<Awaited<ReturnType<typeof generationV2ProjectRepo.findByIdWithWorkflow>>>): ProjectDetailV2 {
  const metrics = p.metrics ?? [];
  const totalTokens = metrics.reduce((s, m) => s + m.tokensIn + m.tokensOut, 0);
  const totalCostUsd = metrics.reduce((s, m) => s + m.costUsd, 0);
  const totalLatencyMs = metrics.reduce((s, m) => s + m.latencyMs, 0);
  return {
    id: p.id,
    topic: p.topic,
    workType: p.workType,
    status: p.status,
    progress: p.progress,
    pipelineVersion: p.pipelineVersion,
    workflowState: p.workflow?.currentState ?? p.status,
    researchCardVersion: p.researchCard?.version ?? null,
    outlineVersion: p.chapterPlans[0]?.outlineVersion ?? null,
    eventCursor: p.events[0]?.id ?? null,
    scoreAp: p.scoreAp,
    errorText: p.errorText,
    hasDocx: Boolean(p.docxUrl),
    hasPdf: Boolean(p.pdfUrl),
    metricsSummary: { totalTokens, totalCostUsd, totalLatencyMs },
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

function toProjectStatus(p: { id: string; status: ProjectStatusV2["status"]; progress: number; pipelineVersion: string; scoreAp: number | null; errorText: string | null; docxUrl: string | null; pdfUrl: string | null; workflow?: { currentState: ProjectStatusV2["status"] } | null }): ProjectStatusV2 {
  return {
    id: p.id,
    status: p.status,
    progress: p.progress,
    workflowState: p.workflow?.currentState ?? p.status,
    pipelineVersion: p.pipelineVersion,
    scoreAp: p.scoreAp,
    errorText: p.errorText,
    hasDocx: Boolean(p.docxUrl),
    hasPdf: Boolean(p.pdfUrl),
  };
}

router.get("/health", (_req, res) => {
  res.json({ ok: true, pipelineVersion: PIPELINE_VERSION, phase: "5B" });
});

router.get("/validation", (_req, res) => {
  return res.json(getProductionValidationOverviewResponse());
});

router.get("/validation/audit", (_req, res) => {
  return res.json(getProductionValidationAudit());
});

router.get("/validation/readiness", (_req, res) => {
  return res.json(getProductionReadinessReportResponse());
});

router.get("/validation/bottlenecks", (_req, res) => {
  return res.json(getBottleneckAnalysisResponse());
});

router.get("/validation/failures", (_req, res) => {
  return res.json(getFailureReportResponse());
});

router.get("/validation/cost", (_req, res) => {
  return res.json(getCostReportResponse());
});

router.get("/validation/quality", (_req, res) => {
  return res.json(getQualityReportResponse());
});

router.get("/validation/performance", (_req, res) => {
  return res.json(getPerformanceReportResponse());
});

router.get("/validation/dashboards/regression", (_req, res) => {
  return res.json(getRegressionDashboard());
});

router.get("/validation/dashboards/cost", (_req, res) => {
  return res.json(getCostDashboard());
});

router.get("/validation/dashboards/latency", (_req, res) => {
  return res.json(getLatencyDashboard());
});

router.get("/validation/dashboards/quality", (_req, res) => {
  return res.json(getQualityDashboard());
});

router.post("/validation/run", async (req, res) => {
  try {
    const quick = Boolean(req.body?.quick);
    const result = await runProductionValidation({
      skipScenarios: Boolean(req.body?.validatorsOnly),
      stressConcurrency: quick ? 3 : 6,
      memoryIterations: quick ? 4 : 8,
    });
    return res.json({ ok: true, ...result });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Production validation failed";
    return res.status(500).json({ error: msg });
  }
});

router.get("/continuous-learning", (_req, res) => {
  return res.json(getContinuousLearningOverview());
});

router.get("/continuous-learning/dashboards", (_req, res) => {
  return res.json(getContinuousLearningDashboards());
});

router.get("/continuous-learning/knowledge-base", (_req, res) => {
  return res.json(getKnowledgeBaseResponse());
});

router.get("/continuous-learning/rankings/prompts", (_req, res) => {
  return res.json({ ranking: getPromptRanking() });
});

router.get("/continuous-learning/rankings/models", (_req, res) => {
  return res.json({ ranking: getModelRanking() });
});

router.get("/continuous-learning/rankings/sources", (_req, res) => {
  return res.json({ ranking: getSourceRanking() });
});

router.get("/continuous-learning/statistics/topics", (_req, res) => {
  return res.json({ topics: getTopicStatistics() });
});

router.get("/continuous-learning/dashboards/regression", (_req, res) => {
  return res.json(getRegressionDashboard());
});

router.get("/continuous-learning/experiments", (_req, res) => {
  return res.json(listExperimentsResponse());
});

router.post("/continuous-learning/experiments", (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name : "Prompt A/B";
  const promptA = typeof req.body?.promptA === "string" ? req.body.promptA : "writer-mvp@3C";
  const promptB = typeof req.body?.promptB === "string" ? req.body.promptB : "writer-mvp@3B";
  return res.json({ ok: true, experiment: createExperiment({ name, promptA, promptB }) });
});

router.post("/continuous-learning/:id/feedback", (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  const rating = typeof req.body?.rating === "number" ? req.body.rating : NaN;
  if (Number.isNaN(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: "rating must be 1-5" });
  }
  const updated = submitUserFeedback(params.data.id, {
    rating,
    comment: typeof req.body?.comment === "string" ? req.body.comment : undefined,
  });
  if (!updated) return res.status(404).json({ error: "Learning record not found" });
  return res.json({ ok: true, record: updated });
});

router.get("/continuous-learning/:id/record", (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  const record = getLearningRecordResponse(params.data.id);
  if (!record) return res.status(404).json({ error: "Record not found" });
  return res.json(record);
});

router.post("/continuous-learning/:id/backfill", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const record = await backfillLearningRecord(params.data.id);
    return res.json({ ok: true, record });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Backfill failed";
    return res.status(400).json({ error: msg });
  }
});

router.get("/optimization", (_req, res) => {
  return res.json(getAdaptiveOptimizationOverview());
});

router.get("/optimization/dashboard", (_req, res) => {
  return res.json(getAdaptiveOptimizationDashboard());
});

router.get("/optimization/history", (req, res) => {
  const limit = typeof req.query.limit === "string" ? Number(req.query.limit) : 100;
  return res.json(getAdaptiveOptimizationHistory(Number.isFinite(limit) ? limit : 100));
});

router.get("/optimization/candidates", (_req, res) => {
  return res.json(getAdaptiveOptimizationCandidates());
});

router.get("/optimization/simulations", (req, res) => {
  const limit = typeof req.query.limit === "string" ? Number(req.query.limit) : 50;
  return res.json(getAdaptiveOptimizationSimulations(Number.isFinite(limit) ? limit : 50));
});

router.get("/optimization/config-versions", (_req, res) => {
  return res.json(getAdaptiveOptimizationConfigVersions());
});

router.get("/optimization/decision-engine", (_req, res) => {
  return res.json(getDecisionEngineReport());
});

router.get("/optimization/simulation-report", (req, res) => {
  const limit = typeof req.query.limit === "string" ? Number(req.query.limit) : 20;
  return res.json(getSimulationReport(Number.isFinite(limit) ? limit : 20));
});

router.post("/optimization/run-cycle", async (req, res) => {
  try {
    const report = await runOptimizationCycle({
      skipBenchmarkRun: Boolean(req.body?.skipBenchmarkRun),
      dryRun: Boolean(req.body?.dryRun),
    });
    return res.json({ ok: true, report });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Optimization cycle failed";
    return res.status(500).json({ error: msg });
  }
});

router.post("/optimization/candidates/:id/approve", (req, res) => {
  const id = req.params.id;
  if (!id) return res.status(400).json({ error: "candidate id required" });
  try {
    const approvedBy = typeof req.body?.approvedBy === "string" ? req.body.approvedBy : "admin";
    const note = typeof req.body?.note === "string" ? req.body.note : undefined;
    return res.json(approveOptimizationCandidate(id, approvedBy, note));
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Approve failed";
    return res.status(400).json({ error: msg });
  }
});

router.post("/optimization/candidates/:id/reject", (req, res) => {
  const id = req.params.id;
  if (!id) return res.status(400).json({ error: "candidate id required" });
  try {
    const rejectedBy = typeof req.body?.rejectedBy === "string" ? req.body.rejectedBy : "admin";
    const note = typeof req.body?.note === "string" ? req.body.note : undefined;
    return res.json(rejectOptimizationCandidate(id, rejectedBy, note));
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Reject failed";
    return res.status(400).json({ error: msg });
  }
});

router.post("/optimization/rollback", (req, res) => {
  const targetVersion =
    typeof req.body?.targetVersion === "number" ? req.body.targetVersion : undefined;
  const result = rollbackOptimization(targetVersion);
  if (!result.ok) return res.status(400).json(result);
  return res.json(result);
});

router.post("/continuous-learning/:id/experiments/:experimentId/assign", (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  const experimentId = req.params.experimentId;
  if (!experimentId) return res.status(400).json({ error: "experimentId required" });
  try {
    return res.json({ ok: true, assignment: assignExperimentVariant(params.data.id, experimentId) });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Assign failed";
    return res.status(400).json({ error: msg });
  }
});

router.post("/run", startLimit, async (req, res) => {
  const parsed = pipelineRunSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message });
  }

  const token = sessionToken(req, res);

  try {
    if (parsed.data.resumeProjectId) {
      const result = await runEndToEndPipelineWithLearning({ ...parsed.data, sessionToken: token, resume: true });
      return res.json({ ok: true, projectId: result.projectId, pipeline: result.pipeline });
    }

    const project = await generationV2ProjectRepo.create({
      sessionToken: token,
      topic: parsed.data.topic.trim(),
      workType: parsed.data.workType ?? "vkr",
      pipelineVersion: PIPELINE_VERSION,
      targetPages: parsed.data.targetPages ?? 65,
      domain: parsed.data.domain,
      status: "draft",
      expiresAt: new Date(Date.now() + env.fileTtlDays * 86400000),
    });
    await generationV2WorkflowRepo.createForProject(project.id);
    await generationV2EventRepo.append(project.id, "PipelineRunAccepted", { phase: "4A" });

    void runEndToEndPipeline({
      ...parsed.data,
      sessionToken: token,
      resumeProjectId: project.id,
      resume: false,
    })
      .then((result) => {
        scheduleLearningRecord(result.projectId, result.pipeline);
      })
      .catch((e) => {
        console.error(`[gen-v2] pipeline background failed project=${project.id}`, e);
      });

    return res.status(202).json({
      ok: true,
      projectId: project.id,
      status: "running",
      progressUrl: `/api/generate/v2/${project.id}/progress`,
      documentUrl: `/api/generate/v2/${project.id}/document`,
    });
  } catch (e) {
    return res.status(500).json({ error: e instanceof Error ? e.message : "Pipeline run failed" });
  }
});

router.post("/", startLimit, async (req, res) => {
  const parsed = createProjectV2Schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message });
  }

  const token = sessionToken(req, res);
  const project = await generationV2Orchestrator.startProject({
    sessionToken: token,
    topic: parsed.data.topic,
    workType: parsed.data.workType,
    targetPages: parsed.data.targetPages,
    domain: parsed.data.domain,
  });

  return res.status(201).json({
    id: project.id,
    status: project.status,
    pipelineVersion: project.pipelineVersion,
  });
});

router.get("/writer-platform", async (_req, res) => {
  const data = await getWriterPlatformResponse();
  return res.json(data);
});

router.get("/writer-platform/contracts", (_req, res) => {
  return res.json(getWriterPlatformContracts());
});

router.get("/writer-platform/agents", (_req, res) => {
  return res.json(getWriterPlatformAgents());
});

router.get("/writer-platform/state-machine", (_req, res) => {
  return res.json(getWriterPlatformStateMachine());
});

router.get("/writer-platform/events", (_req, res) => {
  return res.json(getWriterPlatformEvents());
});

router.get("/writer-platform/metrics", (_req, res) => {
  return res.json(getWriterPlatformMetricsStub());
});

router.post("/writer-platform/run", async (req, res) => {
  const projectId = typeof req.body?.projectId === "string" ? req.body.projectId : "platform-stub";
  const taskId = typeof req.body?.taskId === "string" ? req.body.taskId : undefined;
  try {
    if (projectId === "platform-stub") {
      const { runWriterPlatformStub, buildStubWriterInput } = await import(
        "../services/generation-v2/writer-platform/writer-execution"
      );
      const result = await runWriterPlatformStub(buildStubWriterInput("platform-stub", taskId ?? "task-stub"));
      return res.json({ ok: true, stub: true, ...result });
    }
    const result = await runWriterPlatformPhase2E(projectId, taskId);
    return res.json({ ok: true, ...result });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Writer platform run failed";
    return res.status(400).json({ error: msg });
  }
});

router.get("/:id/writer-platform", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const data = await getWriterPlatformResponse(params.data.id);
    return res.json(data);
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.post("/:id/writer-platform/run", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  const taskId = typeof req.body?.taskId === "string" ? req.body.taskId : undefined;
  try {
    const result = await runWriterPlatformPhase2E(params.data.id, taskId);
    return res.json({ ok: true, ...result });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Writer platform run failed";
    return res.status(400).json({ error: msg });
  }
});

router.get("/runtime", async (_req, res) => {
  try {
    const data = await getRuntimeResponse();
    return res.json(data);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Runtime unavailable";
    return res.status(400).json({ error: msg });
  }
});

router.get("/runtime/providers", async (_req, res) => {
  return res.json(await getRuntimeProvidersResponse());
});

router.get("/runtime/models", (_req, res) => {
  return res.json(getRuntimeModelsResponse());
});

router.get("/runtime/capabilities", (_req, res) => {
  return res.json(getRuntimeCapabilitiesResponse());
});

router.get("/runtime/health", async (_req, res) => {
  return res.json(await getRuntimeHealthResponse());
});

router.get("/runtime/metrics", (_req, res) => {
  return res.json(getRuntimeMetricsResponse());
});

router.post("/runtime/test", async (req, res) => {
  try {
    const modelId = typeof req.body?.modelId === "string" ? req.body.modelId : undefined;
    const result = await postRuntimeTest({ modelId });
    return res.json(result);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Runtime test failed";
    return res.status(400).json({ error: msg });
  }
});

router.post("/:id/writer/run", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  const taskId = typeof req.body?.taskId === "string" ? req.body.taskId : undefined;
  const sectionId = typeof req.body?.sectionId === "string" ? req.body.sectionId : undefined;
  try {
    const result = await runWriterMvpPhase3A(params.data.id, { taskId, sectionId });
    return res.json({ ok: true, ...result });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Writer run failed";
    return res.status(400).json({ error: msg });
  }
});

router.get("/:id/writer/result", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const preview = await getWriterMvpPreviewResponse(params.data.id);
    const data = await getWriterMvpResultResponse(params.data.id);
    return res.json({ ...data, preview });
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.get("/:id/writer/metrics", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const metrics = await getWriterMvpMetricsResponse(params.data.id);
    return res.json(metrics);
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.get("/writer-quality", (_req, res) => {
  return res.json(getWriterQualityOverview());
});

router.get("/writer-quality/benchmarks", (_req, res) => {
  return res.json(getWriterQualityBenchmarksResponse());
});

router.get("/writer-quality/report", (_req, res) => {
  return res.json(buildQualityReport());
});

router.post("/writer-quality/run", async (req, res) => {
  try {
    const limit = typeof req.body?.limit === "number" ? req.body.limit : undefined;
    const result = await runWriterQualityBenchmark({ limit });
    return res.json({ ok: true, ...result });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Writer quality benchmark failed";
    return res.status(400).json({ error: msg });
  }
});

router.get("/:id/research-card", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const data = await getResearchCardResponse(params.data.id);
    return res.json(data);
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.put("/:id/research-card", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  const parsed = updateResearchCardSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message });
  if (!parsed.data.card) return res.status(400).json({ error: "card field required" });
  try {
    const version = await updateResearchCard(params.data.id, parsed.data.card);
    return res.json({ ok: true, version });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Update failed";
    return res.status(400).json({ error: msg });
  }
});

router.post("/:id/research-card/approve", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    await approveResearchCard(params.data.id);
    return res.json({ ok: true, status: "approved" });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Approve failed";
    return res.status(400).json({ error: msg });
  }
});

router.get("/:id/sources", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const data = await getSourcesListResponse(params.data.id);
    return res.json(data);
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.get("/:id/sources/verification", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const data = await getVerificationListResponse(params.data.id);
    return res.json(data);
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.post("/:id/sources/verification/run", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const report = await runSourceVerificationPhase1B2(params.data.id);
    const data = await getVerificationListResponse(params.data.id);
    return res.json({ ok: true, report, items: data.items, status: data.status });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Verification failed";
    return res.status(400).json({ error: msg });
  }
});

router.patch("/:id/sources/:sourceId", async (req, res) => {
  const params = sourceIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid id" });
  const parsed = patchSourceFlagsSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message });
  try {
    const item = await patchSourceUserFlags(params.data.id, params.data.sourceId, parsed.data);
    return res.json({ ok: true, item });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Update failed";
    return res.status(400).json({ error: msg });
  }
});

router.get("/:id/knowledge/normalization", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const data = await getKnowledgeNormalizationResponse(params.data.id);
    return res.json(data);
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.get("/:id/knowledge/graph", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const data = await getKnowledgeGraphResponse(params.data.id);
    if (!data) return res.status(404).json({ error: "Knowledge graph not built" });
    return res.json(data);
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.get("/:id/knowledge/validation", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const validation = await getKnowledgeValidationResponse(params.data.id);
    return res.json(validation);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Validation not available";
    return res.status(404).json({ error: msg });
  }
});

router.post("/:id/knowledge/normalize/run", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const stats = await runKnowledgeNormalizationPhase1C2(params.data.id);
    const graph = await getKnowledgeGraphResponse(params.data.id);
    return res.json({ ok: true, stats, graph });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Normalization failed";
    return res.status(400).json({ error: msg });
  }
});

router.get("/:id/evidence-packs/metrics", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const metrics = await getEvidencePackMetricsResponse(params.data.id);
    return res.json(metrics);
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.get("/:id/evidence-packs/validation", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const validation = await getEvidenceValidationResponse(params.data.id);
    return res.json(validation);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Validation not available";
    return res.status(404).json({ error: msg });
  }
});

router.get("/:id/evidence-packs", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const data = await getEvidencePackListResponse(params.data.id);
    return res.json(data);
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.get("/:id/evidence-packs/:packId", async (req, res) => {
  const params = sourceIdParamSchema.safeParse({ id: req.params.id, sourceId: req.params.packId });
  if (!params.success) return res.status(400).json({ error: "Invalid id" });
  try {
    const data = await getEvidencePackDetail(params.data.id, params.data.sourceId);
    return res.json(data);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Not found";
    return res.status(404).json({ error: msg });
  }
});

router.post("/:id/evidence-packs/run", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const stats = await runEvidencePacksPhase1C3(params.data.id);
    const data = await getEvidencePackListResponse(params.data.id);
    return res.json({ ok: true, stats, items: data.items, status: data.status });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Evidence pack build failed";
    return res.status(400).json({ error: msg });
  }
});

router.get("/:id/research/readiness/metrics", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const metrics = await getResearchReadinessMetricsResponse(params.data.id);
    if (!metrics) return res.status(404).json({ error: "Readiness metrics not available" });
    return res.json(metrics);
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.get("/:id/research/readiness/report", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const report = await getResearchReadinessReportResponse(params.data.id);
    return res.json(report);
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.get("/:id/research/readiness", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const data = await getResearchReadinessResponse(params.data.id);
    return res.json(data);
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.post("/:id/research/readiness/run", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const result = await runResearchReadinessPhase1C4(params.data.id);
    return res.json({ ok: true, metrics: result.metrics, decision: result.decision, report: result.report });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Readiness evaluation failed";
    return res.status(400).json({ error: msg });
  }
});

router.get("/:id/plan/metrics", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const metrics = await getPlanningMetricsResponse(params.data.id);
    if (!metrics) return res.status(404).json({ error: "Planning metrics not available" });
    return res.json(metrics);
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.get("/:id/plan/validation", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const validation = await getPlanningValidationResponse(params.data.id);
    if (!validation) return res.status(404).json({ error: "Planning validation not available" });
    return res.json(validation);
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.get("/:id/plan", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const data = await getPlanningResponse(params.data.id);
    return res.json(data);
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.post("/:id/plan/run", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const result = await runPlanningPhase2A(params.data.id);
    const data = await getPlanningResponse(params.data.id);
    return res.json({ ok: true, metrics: result.metrics, outlineScore: result.metrics.outlineScore, plan: data });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Planning failed";
    return res.status(400).json({ error: msg });
  }
});

router.post("/:id/plan/approve", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const outline = await approvePlanningOutline(params.data.id);
    return res.json({ ok: true, outline, approvedAt: outline.approvedAt });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Approval failed";
    return res.status(400).json({ error: msg });
  }
});

router.get("/:id/writing/readiness", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const readiness = await getWritingReadinessResponse(params.data.id);
    if (!readiness) return res.status(404).json({ error: "Writing readiness not available" });
    return res.json(readiness);
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.get("/:id/writing/metrics", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const metrics = await getWritingMetricsResponse(params.data.id);
    if (!metrics) return res.status(404).json({ error: "Writing metrics not available" });
    return res.json(metrics);
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.get("/:id/writing/validation", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const validation = await getWritingValidationResponse(params.data.id);
    if (!validation) return res.status(404).json({ error: "Writing validation not available" });
    return res.json(validation);
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.get("/:id/writing/packages/:chapterNum", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  const chapterNum = parseInt(req.params.chapterNum, 10);
  if (!Number.isFinite(chapterNum)) return res.status(400).json({ error: "Invalid chapter number" });
  try {
    const pkg = await getChapterWritingPackage(params.data.id, chapterNum);
    if (!pkg) return res.status(404).json({ error: "Chapter package not found" });
    return res.json({ package: pkg });
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.get("/:id/writing/packages", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const data = await getWritingResponse(params.data.id);
    return res.json(data);
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.post("/:id/writing/run", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const result = await runWritingPreparationPhase2B(params.data.id);
    return res.json({ ok: true, readiness: result.readiness, metrics: result.metrics, chapterPackages: result.chapterPackages });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Writing preparation failed";
    return res.status(400).json({ error: msg });
  }
});

router.get("/:id/generation/tasks", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const data = await getGenerationResponse(params.data.id);
    return res.json(data);
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.get("/:id/generation/metrics", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const metrics = await getGenerationMetricsResponse(params.data.id);
    if (!metrics) return res.status(404).json({ error: "Generation metrics not available" });
    return res.json(metrics);
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.get("/:id/generation/dag", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const data = await getGenerationResponse(params.data.id);
    if (!data.dag) return res.status(404).json({ error: "Generation DAG not available" });
    return res.json({ dag: data.dag, tasks: data.tasks.length });
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.get("/:id/generation/validation", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const validation = await getGenerationValidationResponse(params.data.id);
    if (!validation) return res.status(404).json({ error: "Generation validation not available" });
    return res.json(validation);
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.post("/:id/generation/plan/run", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const result = await runGenerationIntelligencePhase2C(params.data.id);
    return res.json({
      ok: true,
      tasks: result.tasks,
      dag: result.dag,
      metrics: result.metrics,
      validation: result.validation,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Generation intelligence failed";
    return res.status(400).json({ error: msg });
  }
});

router.get("/:id/execution", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const data = await getExecutionResponse(params.data.id);
    return res.json(data);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Execution not available";
    return res.status(400).json({ error: msg });
  }
});

router.get("/:id/execution/dag", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const dag = await getExecutionDagResponse(params.data.id);
    return res.json(dag);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Execution DAG not available";
    return res.status(400).json({ error: msg });
  }
});

router.get("/:id/execution/logs", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const data = await getExecutionLogsResponse(params.data.id);
    return res.json(data);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Execution logs not available";
    return res.status(400).json({ error: msg });
  }
});

router.get("/:id/execution/metrics", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const metrics = await getExecutionMetricsResponse(params.data.id);
    return res.json(metrics);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Execution metrics not available";
    return res.status(400).json({ error: msg });
  }
});

router.post("/:id/execution/run", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const result = await runExecutionPhase2D(params.data.id);
    return res.json({
      ok: true,
      status: result.state.control.status,
      progress: result.state.progress,
      metrics: result.state.metrics,
      validation: result.validation,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Execution run failed";
    return res.status(400).json({ error: msg });
  }
});

router.post("/:id/execution/pause", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const data = await pauseExecution(params.data.id);
    return res.json({ ok: true, ...data });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Pause failed";
    return res.status(400).json({ error: msg });
  }
});

router.post("/:id/execution/resume", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const result = await resumeExecution(params.data.id);
    return res.json({
      ok: true,
      status: result.state.control.status,
      progress: result.state.progress,
      metrics: result.state.metrics,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Resume failed";
    return res.status(400).json({ error: msg });
  }
});

router.post("/:id/execution/cancel", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const data = await cancelExecution(params.data.id);
    return res.json({ ok: true, ...data });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Cancel failed";
    return res.status(400).json({ error: msg });
  }
});

router.get("/:id/knowledge/metrics", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const metrics = await getKnowledgeMetricsResponse(params.data.id);
    return res.json(metrics);
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.get("/:id/knowledge", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const data = await getKnowledgeListResponse(params.data.id);
    return res.json(data);
  } catch {
    return res.status(404).json({ error: "Project not found" });
  }
});

router.get("/:id/knowledge/:sourceId", async (req, res) => {
  const params = sourceIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid id" });
  try {
    const data = await getKnowledgeDetailResponse(params.data.id, params.data.sourceId);
    return res.json(data);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Not found";
    return res.status(404).json({ error: msg });
  }
});

router.post("/:id/knowledge/run", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const stats = await runKnowledgeExtractionPhase1C1(params.data.id);
    const data = await getKnowledgeListResponse(params.data.id);
    return res.json({ ok: true, stats, items: data.items, status: data.status, metrics: data.metrics });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Knowledge extraction failed";
    return res.status(400).json({ error: msg });
  }
});

router.get("/:id/progress", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const data = await getPipelineProgressResponse(params.data.id);
    return res.json(data);
  } catch (e) {
    return res.status(500).json({ error: e instanceof Error ? e.message : "Progress fetch failed" });
  }
});

router.get("/:id/document", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });
  try {
    const data = await getPipelineDocumentResponse(params.data.id);
    return res.json(data);
  } catch (e) {
    return res.status(500).json({ error: e instanceof Error ? e.message : "Document fetch failed" });
  }
});

router.get("/:id", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });

  const project = await generationV2ProjectRepo.findByIdWithWorkflow(params.data.id);
  if (!project) return res.status(404).json({ error: "Project not found" });

  return res.json(toProjectDetail(project));
});

router.get("/:id/status", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });

  const project = await generationV2ProjectRepo.findByIdWithWorkflow(params.data.id);
  if (!project) return res.status(404).json({ error: "Project not found" });

  return res.json(toProjectStatus(project));
});

router.get("/:id/events", async (req, res) => {
  const params = projectIdParamSchema.safeParse(req.params);
  if (!params.success) return res.status(400).json({ error: "Invalid project id" });

  const project = await generationV2ProjectRepo.findByIdWithWorkflow(params.data.id);
  if (!project) return res.status(404).json({ error: "Project not found" });

  const cursor = typeof req.query.cursor === "string" ? req.query.cursor : undefined;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  const send = async () => {
    const events = await generationV2EventRepo.listSince(project.id, cursor, 1);
    const last = events[events.length - 1];
    const payload = workflowEvents.buildSsePayload({
      id: project.id,
      status: project.status,
      progress: project.progress,
      workflowState: project.workflow?.currentState ?? project.status,
      scoreAp: project.scoreAp,
      errorText: project.errorText,
      hasDocx: Boolean(project.docxUrl),
      hasPdf: Boolean(project.pdfUrl),
      lastEvent: last
        ? { type: last.type, payload: last.payload, at: last.createdAt.toISOString() }
        : null,
    });
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  await send();
  const interval = setInterval(send, 2000);
  req.on("close", () => clearInterval(interval));
});

export default router;
