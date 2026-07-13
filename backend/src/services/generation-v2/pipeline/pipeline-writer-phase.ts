// @ts-nocheck
import prisma from "../../../lib/prisma";
import { logger } from "../../../lib/logger";
import type { AssembledSection } from "../shared/types/pipeline.types";
import type { GenerationTask } from "../shared/types/generation-intelligence.types";
import type { ChapterWritingPackage } from "../shared/types/writing.types";
import { runWriterMvp } from "../writer-mvp/writer-engine";
import { findWritingPackageForTask } from "../writer-mvp/writer-input-builder";
import { getCostTotal } from "../llm-runtime/cost-tracker";

export interface ProjectPipelineWriterMemory {
  generationTasks?: GenerationTask[];
  chapterWritingPackages?: ChapterWritingPackage[];
  pipelineSections?: AssembledSection[];
}

async function readMemory(projectId: string): Promise<ProjectPipelineWriterMemory> {
  const pm = await prisma.generationV2ProjectMemory.findUnique({ where: { projectId } });
  return (pm?.memoryJson ?? {}) as ProjectPipelineWriterMemory;
}

async function persistSections(projectId: string, sections: AssembledSection[]): Promise<void> {
  const pm = await prisma.generationV2ProjectMemory.findUnique({ where: { projectId } });
  const existing = (pm?.memoryJson ?? {}) as Record<string, unknown>;
  await prisma.generationV2ProjectMemory.upsert({
    where: { projectId },
    create: {
      projectId,
      version: 1,
      memoryJson: { ...existing, pipelineSections: sections } as object,
    },
    update: {
      memoryJson: { ...existing, pipelineSections: sections } as object,
    },
  });
}

/** Runs Writer MVP for all section generation tasks — Writer Engine unchanged. */
export async function runPipelineWriterPhase(projectId: string): Promise<{
  sections: AssembledSection[];
  costUsd: number;
}> {
  const [project, mem] = await Promise.all([
    prisma.generationV2Project.findUnique({ where: { id: projectId } }),
    readMemory(projectId),
  ]);
  if (!project) throw new Error("Project not found");
  if (!mem.generationTasks?.length) throw new Error("Generation tasks missing");
  if (!mem.chapterWritingPackages?.length) throw new Error("Writing packages missing");

  const sectionTasks = mem.generationTasks
    .filter((t) => t.writingPackage.kind === "section")
    .sort((a, b) => {
      const ca = a.writingPackage.chapterNum ?? 0;
      const cb = b.writingPackage.chapterNum ?? 0;
      if (ca !== cb) return ca - cb;
      return (a.writingPackage.sectionNum ?? 0) - (b.writingPackage.sectionNum ?? 0);
    });

  const costBefore = getCostTotal();
  const sections: AssembledSection[] = [];

  for (const task of sectionTasks) {
    const writingPackage = findWritingPackageForTask(task, mem.chapterWritingPackages);
    const result = await runWriterMvp({
      projectId,
      topic: project.topic,
      taskId: task.id,
      generationTask: task,
      writingPackage,
    });

    const section: AssembledSection = {
      sectionId: result.output.sectionId,
      taskId: task.id,
      chapterNum: result.output.chapterNum,
      sectionNum: writingPackage.sectionNum ?? 1,
      title: result.output.sectionTitle,
      text: result.output.generatedText,
      wordCount: result.output.wordCount,
      citationsUsed: result.output.citationsUsed,
    };
    sections.push(section);

    await prisma.generationV2Section.updateMany({
      where: { projectId, title: { contains: writingPackage.sectionMemory.title.slice(0, 20) } },
      data: {
        content: result.output.generatedText,
        status: "completed",
        memorySnapshot: writingPackage.sectionPlan ?? undefined,
      },
    });
  }

  await persistSections(projectId, sections);
  logger.info(`[gen-v2] pipeline writer project=${projectId} sections=${sections.length}`);

  return { sections, costUsd: getCostTotal() - costBefore };
}

export async function loadPipelineSections(projectId: string): Promise<AssembledSection[]> {
  const mem = await readMemory(projectId);
  return mem.pipelineSections ?? [];
}
