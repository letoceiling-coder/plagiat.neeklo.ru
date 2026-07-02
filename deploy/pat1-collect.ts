import fs from "fs";
import path from "path";
import prisma from "./src/lib/prisma";
import { storage } from "./src/services/storage";
import { loadPipelineState } from "./src/services/generation-v2/pipeline/checkpoint-recovery";
import { getUsageSnapshot } from "./src/services/generation-v2/llm-runtime/usage-tracker";

const projectId = process.env.PAT1_PROJECT_ID!;
const OUT = process.env.PAT1_OUT!;
const artDir = path.join(OUT, projectId);
fs.mkdirSync(artDir, { recursive: true });

async function main() {
  const state = await loadPipelineState(projectId);
  if (!state) throw new Error("No pipeline state");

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

  const docxKey = state.document?.metadata.docxKey;
  if (docxKey) {
    fs.writeFileSync(path.join(artDir, "document.docx"), await storage.read(docxKey));
  }

  const writerEvents = events.filter((e) => /writer/i.test(e.type));
  fs.writeFileSync(path.join(artDir, "pipeline-state.json"), JSON.stringify(state, null, 2));
  fs.writeFileSync(path.join(artDir, "pipeline-logs.json"), JSON.stringify(events, null, 2));
  fs.writeFileSync(path.join(artDir, "writer-logs.json"), JSON.stringify(writerEvents, null, 2));
  fs.writeFileSync(path.join(artDir, "runtime-logs.json"), JSON.stringify(getUsageSnapshot(), null, 2));

  const metrics = {
    topic: project?.topic,
    projectId,
    status: state.status,
    costUsd: state.metrics.totalCostUsd,
    qualityScore: state.metrics.qualityScore,
    docxSizeBytes: state.metrics.docxSizeBytes,
    pageCount: project?.targetPages ?? Math.max(1, Math.ceil(state.metrics.totalWords / 300)),
    sourcesTotal,
    sourcesVerified,
    claimsCount,
    evidenceCount,
    conceptsCount,
    entitiesCount,
    referencesCount: state.metrics.referencesCount,
    totalWords: state.metrics.totalWords,
    sectionsWritten: state.metrics.sectionsWritten,
    chaptersMerged: state.metrics.chaptersMerged,
    tokensIn: state.metrics.tokensIn,
    tokensOut: state.metrics.tokensOut,
    modelsUsed: [...new Set(metricsRows.map((m) => m.modelId).filter(Boolean))],
    docxUrl: state.document?.metadata.docxUrl ?? null,
    validation: state.document?.validation ?? null,
    qualityReportJson: qualityReport?.reportJson ?? null,
    stages: state.stages.map((s) => ({ id: s.id, label: s.label, status: s.status, elapsedMs: s.elapsedMs, costUsd: s.costUsd })),
  };

  fs.writeFileSync(path.join(artDir, "metrics.json"), JSON.stringify(metrics, null, 2));
  fs.writeFileSync(path.join(OUT, "last-run.json"), JSON.stringify({ projectId, artDir, metrics }, null, 2));
  console.log(JSON.stringify({ ok: true, artDir, metrics }, null, 2));
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
