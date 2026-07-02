import fs from "fs";
import path from "path";
import prisma from "./src/lib/prisma";
import { storage } from "./src/services/storage";
import { resumeEndToEndPipeline } from "./src/services/generation-v2/pipeline/pipeline-handler";
import { resetCostTracker, getCostTotal } from "./src/services/generation-v2/llm-runtime/cost-tracker";
import { getUsageSnapshot, resetUsageTracker } from "./src/services/generation-v2/llm-runtime/usage-tracker";
import { loadPipelineState } from "./src/services/generation-v2/pipeline/checkpoint-recovery";

const projectId = process.env.PAT1_PROJECT_ID!;
const OUT = process.env.PAT1_OUT!;
const startedWall = Date.now();

async function main() {
  resetCostTracker();
  resetUsageTracker();
  const t0 = Date.now();
  const pipeline = await resumeEndToEndPipeline(projectId);
  const elapsedMs = Date.now() - t0;
  const artDir = path.join(OUT, projectId);
  fs.mkdirSync(artDir, { recursive: true });

  const [sourcesTotal, sourcesVerified, claimsCount, evidenceCount, conceptsCount, entitiesCount, project, events, qualityReport, metricsRows] =
    await Promise.all([
      prisma.generationV2Source.count({ where: { projectId } }),
      prisma.generationV2Source.count({ where: { projectId, verification: "verified", userExcluded: false } }),
      prisma.generationV2Claim.count({ where: { projectId } }),
      prisma.generationV2EvidencePack.count({ where: { projectId } }),
      prisma.generationV2Concept.count({ where: { projectId } }),
      prisma.generationV2Entity.count({ where: { projectId } }),
      prisma.generationV2Project.findUnique({ where: { id: projectId } }),
      prisma.generationV2Event.findMany({ where: { projectId }, orderBy: { createdAt: "asc" } }),
      prisma.generationV2QualityReport.findUnique({ where: { projectId } }),
      prisma.generationV2Metrics.findMany({ where: { projectId } }),
    ]);

  const runtimeUsage = getUsageSnapshot();
  const writerEvents = events.filter((e) => /writer/i.test(e.type));
  const docxKey = pipeline.document?.metadata.docxKey;
  if (docxKey) {
    const buf = await storage.read(docxKey);
    fs.writeFileSync(path.join(artDir, "document.docx"), buf);
  }

  const state = (await loadPipelineState(projectId)) ?? pipeline;
  fs.writeFileSync(path.join(artDir, "pipeline-state.json"), JSON.stringify(state, null, 2));
  fs.writeFileSync(path.join(artDir, "pipeline-logs.json"), JSON.stringify(events, null, 2));
  fs.writeFileSync(path.join(artDir, "writer-logs.json"), JSON.stringify(writerEvents, null, 2));
  fs.writeFileSync(path.join(artDir, "runtime-logs.json"), JSON.stringify(runtimeUsage, null, 2));

  const modelIds = [...new Set(metricsRows.map((m) => m.modelId).filter(Boolean))];
  const metrics = {
    projectId,
    status: pipeline.status,
    wallElapsedMs: Date.now() - startedWall,
    pipelineElapsedMs: elapsedMs,
    costUsd: getCostTotal(),
    topic: project?.topic,
    qualityScore: pipeline.metrics.qualityScore,
    docxSizeBytes: pipeline.metrics.docxSizeBytes,
    pageCount: project?.targetPages ?? Math.max(1, Math.ceil(pipeline.metrics.totalWords / 300)),
    sourcesTotal,
    sourcesVerified,
    claimsCount,
    evidenceCount,
    conceptsCount,
    entitiesCount,
    referencesCount: pipeline.metrics.referencesCount,
    totalWords: pipeline.metrics.totalWords,
    sectionsWritten: pipeline.metrics.sectionsWritten,
    chaptersMerged: pipeline.metrics.chaptersMerged,
    tokensIn: metricsRows.reduce((s, m) => s + m.tokensIn, 0),
    tokensOut: metricsRows.reduce((s, m) => s + m.tokensOut, 0),
    modelsUsed: modelIds,
    docxUrl: pipeline.document?.metadata.docxUrl ?? null,
    validation: pipeline.document?.validation ?? null,
    qualityReportJson: qualityReport?.reportJson ?? null,
    stages: state.stages.map((s) => ({ id: s.id, label: s.label, status: s.status, elapsedMs: s.elapsedMs, costUsd: s.costUsd })),
  };

  fs.writeFileSync(path.join(artDir, "metrics.json"), JSON.stringify(metrics, null, 2));
  fs.writeFileSync(path.join(OUT, "last-run.json"), JSON.stringify({ projectId, artDir, metrics }, null, 2));

  if (pipeline.status === "completed") {
    try {
      const { scheduleLearningRecord } = await import("./src/services/generation-v2/continuous-learning");
      scheduleLearningRecord(projectId, pipeline);
    } catch {
      /* optional CL */
    }
  }

  console.log(JSON.stringify({ ok: true, projectId, status: pipeline.status, elapsedMs, costUsd: getCostTotal() }));
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
