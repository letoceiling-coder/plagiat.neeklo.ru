#!/usr/bin/env bash
set -eu

TOPIC='Разработка системы искусственного интеллекта для автоматизации подготовки выпускных квалификационных работ'
OUT=/opt/plagiat/backend/data/pipeline-e2e/acceptance-test-1
mkdir -p "$OUT"

# Operational patch: V2 pipeline uses GenerationV2Project IDs; legacy usage-tracker skips missing V1 row
python3 - <<'PY'
from pathlib import Path
p = Path('/opt/plagiat/backend/src/services/generation/usage-tracker.ts')
text = p.read_text()
text = text.replace('    select: { metadata: true },\n  if (!project) return entry;\n  });', '    select: { metadata: true },\n  });\n  if (!project) return entry;')
if 'if (!project) return entry;' not in text:
    text = text.replace(
        '  const meta = (project?.metadata as Record<string, unknown> | null) ?? {};',
        '  if (!project) return entry;\n  const meta = (project.metadata as Record<string, unknown> | null) ?? {};'
    )
p.write_text(text)
PY

cat > /opt/plagiat/backend/pat1-run.ts << 'TSEND'
import fs from "fs";
import path from "path";
import prisma from "./src/lib/prisma";
import { storage } from "./src/services/storage";
import { runEndToEndPipeline } from "./src/services/generation-v2/pipeline";
import { resetCostTracker, getCostTotal } from "./src/services/generation-v2/llm-runtime/cost-tracker";
import { getUsageSnapshot, resetUsageTracker } from "./src/services/generation-v2/llm-runtime/usage-tracker";
import { loadPipelineState } from "./src/services/generation-v2/pipeline/checkpoint-recovery";

const TOPIC = process.env.PAT1_TOPIC!;
const OUT = process.env.PAT1_OUT!;
const startedWall = Date.now();

async function main() {
  resetCostTracker();
  resetUsageTracker();
  const t0 = Date.now();
  const { projectId, pipeline } = await runEndToEndPipeline({ topic: TOPIC, workType: "vkr" });
  const elapsedMs = Date.now() - t0;
  const artDir = path.join(OUT, projectId);
  fs.mkdirSync(artDir, { recursive: true });

  const [sourcesTotal, sourcesVerified, claimsCount, evidenceCount, conceptsCount, entitiesCount, project, events, qualityReport, metricsRows] = await Promise.all([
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
  const tokensIn = metricsRows.reduce((s, m) => s + m.tokensIn, 0);
  const tokensOut = metricsRows.reduce((s, m) => s + m.tokensOut, 0);

  const metrics = {
    topic: TOPIC,
    projectId,
    status: pipeline.status,
    wallElapsedMs: Date.now() - startedWall,
    pipelineElapsedMs: elapsedMs,
    costUsd: getCostTotal(),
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
    tokensIn,
    tokensOut,
    modelsUsed: modelIds,
    docxUrl: pipeline.document?.metadata.docxUrl ?? null,
    validation: pipeline.document?.validation ?? null,
    qualityReportJson: qualityReport?.reportJson ?? null,
    documentMetadata: pipeline.document?.metadata ?? null,
    stages: state.stages.map((s) => ({ id: s.id, label: s.label, status: s.status, elapsedMs: s.elapsedMs, costUsd: s.costUsd })),
  };
  fs.writeFileSync(path.join(artDir, "metrics.json"), JSON.stringify(metrics, null, 2));
  fs.writeFileSync(path.join(OUT, "last-run.json"), JSON.stringify({ projectId, artDir, metrics }, null, 2));

  if (pipeline.status === "completed") {
    try {
      const { scheduleLearningRecord } = await import("./src/services/generation-v2/continuous-learning");
      scheduleLearningRecord(projectId, pipeline);
    } catch {
      /* CL module optional on prod */
    }
  }

  console.log(JSON.stringify({ ok: true, projectId, artDir, status: pipeline.status, elapsedMs, costUsd: getCostTotal() }));
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
TSEND

echo "=== PAT1 Production Acceptance Test ==="
echo "Topic: $TOPIC"
echo "GEN_MOCK_MODE=0 (real LLM)"

docker run --rm --network plagiat_default \
  -v /opt/plagiat/backend:/app \
  -v /opt/plagiat/.env:/run/.env:ro \
  -v plagiat_storage:/app/storage \
  -e DATABASE_URL='postgresql://plagiat:5e878dccecbb30c2d790146bd9ae68c3@postgres:5432/plagiat?schema=public' \
  -e REDIS_URL=redis://redis:6379 \
  -e STORAGE_DIR=/app/storage \
  -e AI_PROVIDER=real \
  -e WRITER_ADAPTER_MODE=production \
  -e GEN_MOCK_MODE=0 \
  -e PAT1_TOPIC="$TOPIC" \
  -e PAT1_OUT="$OUT" \
  -w /app \
  node:22-bookworm \
  bash -lc '
    set -a
    [ -f /run/.env ] && . /run/.env
    set +a
    export GEN_MOCK_MODE=0
    export AI_PROVIDER=real
    node node_modules/tsx/dist/cli.mjs pat1-run.ts
  ' 2>&1 | tee "$OUT/run.log"

rm -f /opt/plagiat/backend/pat1-run.ts
echo "=== Done ==="
