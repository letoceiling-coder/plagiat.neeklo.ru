// @ts-nocheck
import prisma from "../../../lib/prisma";
import { logger } from "../../../lib/logger";
import { generationV2EventRepo, generationV2ProjectRepo } from "../shared/repositories/prisma.repositories";
import type { PipelineDocument, PipelineRunState, PipelineStageId } from "../shared/types/pipeline.types";
import { runResearchSubgraphPhase1A } from "../research/research-subgraph";
import { runPlanningSubgraphPhase2A } from "../planner/planning-subgraph";
import { runWritingPreparationSubgraphPhase2B } from "../writing/writing-subgraph";
import { runGenerationIntelligenceSubgraphPhase2C } from "../generation-intelligence/generation-subgraph";
import type { ProjectPlanningMemory } from "../planner/planning-handler";
import { resetCostTracker, getCostTotal } from "../llm-runtime/cost-tracker";
import { resetUsageTracker } from "../llm-runtime/usage-tracker";
import { mergeChapters, mergeChaptersToBody } from "./chapter-merge";
import { buildDocumentMetadata, validateDocument } from "./document-metadata";
import { exportDocxToStorage } from "./docx-assembly";
import { formatReferencesSection, loadProjectReferences } from "./references-generator";
import { generateTocFromChapters } from "./toc-generator";
import {
  completeStage,
  createInitialPipelineState,
  failStage,
  markResearchSubgraphComplete,
  startStage,
} from "./progress-tracker";
import {
  getResumeStageIndex,
  isStageCompleted,
  loadPipelineState,
  persistPipelineState,
  saveCheckpoint,
} from "./checkpoint-recovery";
import { finalizePipelineMetrics, updatePipelineMetricsFromSections } from "./pipeline-metrics";
import { loadPipelineSections, runPipelineWriterPhase } from "./pipeline-writer-phase";
import { PIPELINE_STAGE_ORDER, RESEARCH_SUBGRAPH_STAGES } from "./pipeline.constants";

async function readPlanningMemory(projectId: string): Promise<ProjectPlanningMemory> {
  const pm = await prisma.generationV2ProjectMemory.findUnique({ where: { projectId } });
  return (pm?.memoryJson ?? {}) as ProjectPlanningMemory;
}

function chapterTitleMap(mem: ProjectPlanningMemory): Map<number, string> {
  const titles = new Map<number, string>();
  mem.planningOutline?.chapters?.forEach((ch) => titles.set(ch.number, ch.title));
  return titles;
}

async function runStage(
  state: PipelineRunState,
  stageId: PipelineStageId,
  fn: () => Promise<void>
): Promise<PipelineRunState> {
  if (isStageCompleted(state, stageId)) return state;

  let next = startStage(state, stageId);
  await persistPipelineState(next);
  const costBefore = getCostTotal();

  try {
    await fn();
    next = completeStage(next, stageId, { costUsd: getCostTotal() - costBefore });
    next = saveCheckpoint(next, stageId);
    await persistPipelineState(next);
    await generationV2EventRepo.append(state.projectId, "PipelineStageCompleted", { stageId });
    return next;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    next = failStage(next, stageId, msg);
    await persistPipelineState(next);
    await generationV2ProjectRepo.updateStatus(state.projectId, "error");
    throw e;
  }
}

export async function assembleDocument(projectId: string, topic: string): Promise<PipelineDocument> {
  const sections = await loadPipelineSections(projectId);
  const mem = await readPlanningMemory(projectId);
  const chapters = mergeChapters(sections, chapterTitleMap(mem));
  const referencesEntries = await loadProjectReferences(projectId);
  const references = formatReferencesSection(referencesEntries);
  const toc = generateTocFromChapters(chapters);
  const body = mergeChaptersToBody(chapters);

  const doc: PipelineDocument = {
    title: mem.planningOutline?.title ?? `ВКР: ${topic}`,
    topic,
    toc,
    references,
    body,
    chapters,
    metadata: buildDocumentMetadata({
      topic,
      workType: "vkr",
      sectionCount: sections.length,
      chapterCount: chapters.length,
      referenceCount: referencesEntries.length,
      totalWords: sections.reduce((s, x) => s + x.wordCount, 0),
      docxKey: null,
      docxUrl: null,
      docxSizeBytes: 0,
    }),
    validation: { ok: true, errors: [], warnings: [] },
  };

  doc.validation = validateDocument(doc);
  return doc;
}

export async function runPipelineCoordinator(
  projectId: string,
  opts?: { resume?: boolean; resetMetrics?: boolean }
): Promise<PipelineRunState> {
  const project = await prisma.generationV2Project.findUnique({ where: { id: projectId } });
  if (!project) throw new Error("Project not found");

  if (opts?.resetMetrics !== false) {
    resetCostTracker();
    resetUsageTracker();
  }

  let state = (opts?.resume ? await loadPipelineState(projectId) : null) ?? createInitialPipelineState(projectId, project.topic);

  if (state.status !== "completed") {
    state = { ...state, status: "running", startedAt: state.startedAt ?? new Date().toISOString() };
    await persistPipelineState(state);
    await generationV2EventRepo.append(projectId, "PipelineStarted", { runId: state.runId });
    await generationV2ProjectRepo.updateStatus(projectId, "researching", Math.max(5, state.overallProgress));
  }

  const startIdx = opts?.resume ? getResumeStageIndex(state) : 0;

  try {
    if (startIdx <= RESEARCH_SUBGRAPH_STAGES.indexOf("evidence_packs") && !isStageCompleted(state, "evidence_packs")) {
      const costBefore = getCostTotal();
      await runResearchSubgraphPhase1A(projectId);
      state = markResearchSubgraphComplete(state, getCostTotal() - costBefore);
      state = saveCheckpoint(state, "evidence_packs");
      await persistPipelineState(state);
    }

    const postResearch = PIPELINE_STAGE_ORDER.slice(
      Math.max(startIdx, RESEARCH_SUBGRAPH_STAGES.length)
    );

    for (const { id: stageId } of postResearch) {
      switch (stageId) {
        case "planning":
          state = await runStage(state, stageId, () => runPlanningSubgraphPhase2A(projectId));
          break;
        case "writing_packages":
          state = await runStage(state, stageId, () => runWritingPreparationSubgraphPhase2B(projectId));
          break;
        case "generation_intelligence":
          state = await runStage(state, stageId, () => runGenerationIntelligenceSubgraphPhase2C(projectId));
          break;
        case "execution":
          state = await runStage(state, stageId, async () => {
            logger.info(`[gen-v2] pipeline execution handoff project=${projectId}`);
          });
          break;
        case "writer":
          state = await runStage(state, stageId, () => runPipelineWriterPhase(projectId).then(() => undefined));
          state = updatePipelineMetricsFromSections(state, await loadPipelineSections(projectId));
          await persistPipelineState(state);
          break;
        case "section_merge":
          state = await runStage(state, stageId, async () => {
            if (!(await loadPipelineSections(projectId)).length) throw new Error("No sections to merge");
          });
          break;
        case "chapter_merge":
          state = await runStage(state, stageId, async () => {
            const mem = await readPlanningMemory(projectId);
            mergeChapters(await loadPipelineSections(projectId), chapterTitleMap(mem));
          });
          break;
        case "references":
          state = await runStage(state, stageId, () => loadProjectReferences(projectId).then(() => undefined));
          break;
        case "toc":
          state = await runStage(state, stageId, async () => {
            const mem = await readPlanningMemory(projectId);
            generateTocFromChapters(
              mergeChapters(await loadPipelineSections(projectId), chapterTitleMap(mem))
            );
          });
          break;
        case "docx_export": {
          let assembled: PipelineDocument | null = null;
          state = await runStage(state, stageId, async () => {
            assembled = await assembleDocument(projectId, project.topic);
            const exported = await exportDocxToStorage(projectId, assembled);
            assembled.metadata.docxKey = exported.key;
            assembled.metadata.docxUrl = exported.url;
            assembled.metadata.docxSizeBytes = exported.sizeBytes;
            await prisma.generationV2Project.update({
              where: { id: projectId },
              data: { docxUrl: exported.url, progress: 95 },
            });
          });
          if (assembled) {
            state = {
              ...state,
              document: assembled,
              metrics: {
                ...state.metrics,
                docxSizeBytes: assembled.metadata.docxSizeBytes,
                referencesCount: assembled.metadata.referenceCount,
                chaptersMerged: assembled.chapters.length,
              },
            };
            await persistPipelineState(state);
          }
          break;
        }
        case "document_validation": {
          let validated: PipelineDocument | null = null;
          state = await runStage(state, stageId, async () => {
            const doc = state.document ?? (await assembleDocument(projectId, project.topic));
            const validation = validateDocument(doc);
            if (!validation.ok) throw new Error(validation.errors.join("; "));
            validated = { ...doc, validation };
          });
          if (validated) {
            state = { ...state, document: validated };
            await persistPipelineState(state);
          }
          break;
        }
      }

      const dbStatus =
        stageId === "docx_export" || stageId === "document_validation"
          ? "exporting"
          : stageId === "writer"
            ? "writing"
            : "planning";
      await generationV2ProjectRepo.updateStatus(projectId, dbStatus, Math.min(99, state.overallProgress));
    }

    state = finalizePipelineMetrics({
      ...state,
      status: "completed",
      finishedAt: new Date().toISOString(),
      overallProgress: 100,
      currentStage: null,
    });
    await persistPipelineState(state);
    await generationV2ProjectRepo.updateStatus(projectId, "done", 100);
    await generationV2EventRepo.append(projectId, "PipelineCompleted", { runId: state.runId, metrics: state.metrics });
    logger.info(`[gen-v2] pipeline completed project=${projectId}`);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    state = { ...state, status: "failed", error: msg, finishedAt: new Date().toISOString() };
    await persistPipelineState(state);
    await prisma.generationV2Project.update({ where: { id: projectId }, data: { status: "error", errorText: msg } });
    throw e;
  }

  return state;
}
