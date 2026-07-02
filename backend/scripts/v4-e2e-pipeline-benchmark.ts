/**

 * Phase 4A — End-to-End Pipeline benchmark (10 topics outside Golden Dataset).

 * Sprint: saves DOCX, logs, and per-topic metrics under data/pipeline-e2e/runs/.

 */

import { GOLDEN_DATASET } from "../src/services/generation-v2/writer-quality/golden-dataset";

import { runEndToEndPipeline } from "../src/services/generation-v2/pipeline";
import { scheduleLearningRecord } from "../src/services/generation-v2/continuous-learning";

import { resetCostTracker, getCostTotal } from "../src/services/generation-v2/llm-runtime/cost-tracker";

import { getUsageSnapshot, resetUsageTracker } from "../src/services/generation-v2/llm-runtime/usage-tracker";

import prisma from "../src/lib/prisma";

import { storage } from "../src/services/storage";

import fs from "fs";

import path from "path";



const E2E_TOPICS = [

  "Блокчейн-технологии в системе здравоохранения",

  "Машинное обучение в прогнозировании спроса на недвижимость",

  "Цифровой рубль и трансформация платёжных систем",

  "ESG-отчётность нефтегазового сектора",

  "Квантовые алгоритмы в криптографии",

  "Нейроинтерфейсы в реабилитации пациентов",

  "Автономный транспорт в городской логистике",

  "Метавселенные в корпоративном обучении",

  "Беспилотная авиация в агросекторе",

  "Генеративный ИИ в правовой экспертизе",

];



const OUT_DIR = path.join(process.cwd(), "data", "pipeline-e2e");



async function saveRunArtifacts(

  projectId: string,

  topic: string,

  pipeline: Awaited<ReturnType<typeof runEndToEndPipeline>>["pipeline"]

) {

  const artDir = path.join(OUT_DIR, "runs", projectId);

  fs.mkdirSync(artDir, { recursive: true });



  const [sourcesCount, claimsCount, evidenceCount, project, events] = await Promise.all([

    prisma.generationV2Source.count({ where: { projectId } }),

    prisma.generationV2Claim.count({ where: { projectId } }),

    prisma.generationV2EvidencePack.count({ where: { projectId } }),

    prisma.generationV2Project.findUnique({ where: { id: projectId } }),

    prisma.generationV2Event.findMany({ where: { projectId }, orderBy: { createdAt: "asc" } }),

  ]);



  const runtimeUsage = getUsageSnapshot();

  const writerEvents = events.filter((e) => /writer/i.test(e.type));

  const docxKey = pipeline.document?.metadata.docxKey;



  if (docxKey) {

    const buf = await storage.read(docxKey);

    fs.writeFileSync(path.join(artDir, "document.docx"), buf);

  }



  let pdfSaved = false;

  if (project?.pdfUrl) {

    const pdfPath = project.pdfUrl.replace(/^\/api\/files\//, "").replace(/^\/storage\//, "");

    try {

      const pdfBuf = await storage.read(pdfPath);

      fs.writeFileSync(path.join(artDir, "document.pdf"), pdfBuf);

      pdfSaved = true;

    } catch {

      fs.writeFileSync(path.join(artDir, "document.pdf.txt"), `pdfUrl=${project.pdfUrl} (not in storage)`);

    }

  }



  fs.writeFileSync(path.join(artDir, "pipeline-logs.json"), JSON.stringify(events, null, 2));

  fs.writeFileSync(path.join(artDir, "writer-logs.json"), JSON.stringify(writerEvents, null, 2));

  fs.writeFileSync(path.join(artDir, "runtime-logs.json"), JSON.stringify(runtimeUsage, null, 2));

  fs.writeFileSync(

    path.join(artDir, "metrics.json"),

    JSON.stringify(

      {

        topic,

        projectId,

        costUsd: getCostTotal(),

        docxSizeBytes: pipeline.metrics.docxSizeBytes,

        pageCount: project?.targetPages ?? Math.max(1, Math.ceil(pipeline.metrics.totalWords / 300)),

        sourcesCount,

        claimsCount,

        evidenceCount,

        referencesCount: pipeline.metrics.referencesCount,

        totalWords: pipeline.metrics.totalWords,

        pdfSaved,

        pdfUrl: project?.pdfUrl ?? null,

      },

      null,

      2

    )

  );



  return { sourcesCount, claimsCount, evidenceCount, pageCount: project?.targetPages ?? Math.max(1, Math.ceil(pipeline.metrics.totalWords / 300)), pdfSaved };

}



async function main() {

  const goldenTopics = new Set(GOLDEN_DATASET.map((g) => g.topic.toLowerCase()));

  const topics = E2E_TOPICS.filter((t) => !goldenTopics.has(t.toLowerCase()));

  const limitArg = process.argv.find((a) => a.startsWith("--limit="));

  const limit = limitArg ? Number(limitArg.split("=")[1]) : topics.length;

  const runTopics = topics.slice(0, limit);



  console.log("--- Phase 4A E2E Pipeline Benchmark ---");

  console.log(`Topics (non-golden): ${runTopics.length}`);

  fs.mkdirSync(path.join(OUT_DIR, "runs"), { recursive: true });



  const results: Array<Record<string, unknown>> = [];



  for (const topic of runTopics) {

    resetCostTracker();

    resetUsageTracker();

    const started = Date.now();

    console.log(`\n>> ${topic}`);



    try {

      const { projectId, pipeline } = await runEndToEndPipeline({ topic, workType: "vkr" });

      const elapsedMs = Date.now() - started;

      const artifacts = await saveRunArtifacts(projectId, topic, pipeline);

      const row = {

        topic,

        projectId,

        status: pipeline.status,

        qualityScore: pipeline.metrics.qualityScore,

        costUsd: getCostTotal(),

        elapsedMs,

        pageCount: artifacts.pageCount,

        sourcesCount: artifacts.sourcesCount,

        claimsCount: artifacts.claimsCount,

        evidenceCount: artifacts.evidenceCount,

        docxSizeBytes: pipeline.metrics.docxSizeBytes,

        referencesCount: pipeline.metrics.referencesCount,

        totalWords: pipeline.metrics.totalWords,

        sectionsWritten: pipeline.metrics.sectionsWritten,

        docxUrl: pipeline.document?.metadata.docxUrl ?? null,

        pdfSaved: artifacts.pdfSaved,

        artifactsDir: path.join("runs", projectId),

      };

      results.push(row);

      console.log(JSON.stringify(row, null, 2));
      if (pipeline.status === "completed") {
        scheduleLearningRecord(projectId, pipeline);
      }
    } catch (e) {

      const err = e instanceof Error ? e.message : String(e);

      results.push({ topic, error: err });

      console.error("FAILED:", err);

    }

  }



  const ok = results.filter((r) => !r.error);

  const summary = {

    total: results.length,

    succeeded: ok.length,

    failed: results.length - ok.length,

    avgCostUsd: ok.length ? ok.reduce((s, r) => s + (r.costUsd as number), 0) / ok.length : 0,

    avgElapsedMs: ok.length ? ok.reduce((s, r) => s + (r.elapsedMs as number), 0) / ok.length : 0,

    avgDocxBytes: ok.length ? ok.reduce((s, r) => s + (r.docxSizeBytes as number), 0) / ok.length : 0,

    avgSources: ok.length ? ok.reduce((s, r) => s + (r.sourcesCount as number), 0) / ok.length : 0,

    avgClaims: ok.length ? ok.reduce((s, r) => s + (r.claimsCount as number), 0) / ok.length : 0,

    avgEvidence: ok.length ? ok.reduce((s, r) => s + (r.evidenceCount as number), 0) / ok.length : 0,

  };



  console.log("\n=== Summary ===");

  console.log(JSON.stringify(summary, null, 2));

  fs.writeFileSync(path.join(OUT_DIR, "last-e2e-benchmark.json"), JSON.stringify({ summary, results }, null, 2));

  await prisma.$disconnect();

}



main().catch((e) => {

  console.error(e);

  process.exit(1);

});


