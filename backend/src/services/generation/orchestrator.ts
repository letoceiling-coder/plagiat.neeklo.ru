import prisma from "../../lib/prisma";
import { env } from "../../config/env";
import { classifyDomain } from "./llm";
import {
  generateOutline,
  saveOutline,
  syncSectionsFromOutline,
} from "./outline";
import type { VkrOutline } from "./types";
import { researchSources, logGen } from "./source-research";
import { writeSection, auditSectionStrict } from "./writer";
import { runApPass, finalizeExports } from "./ap-pass";
import { sanitizeAllSections } from "./section-sanitize";
import { ensureSectionDepth, enforceQualityBeforeExport } from "./quality-gate";

export async function runResearchAndPlan(projectId: string) {
  const project = await prisma.generationProject.findUnique({ where: { id: projectId } });
  if (!project) throw new Error("Project not found");

  const domain = project.domain || (await classifyDomain(project.topic, projectId));
  await prisma.generationProject.update({ where: { id: projectId }, data: { domain } });

  await researchSources(projectId, project.topic, domain);
  await prisma.generationProject.update({ where: { id: projectId }, data: { progress: 18 } });

  const outline = await generateOutline(projectId, project.topic, domain);
  await syncSectionsFromOutline(projectId, outline);
}

export async function runFullGeneration(projectId: string) {
  const project = await prisma.generationProject.findUnique({ where: { id: projectId } });
  if (!project) throw new Error("Project not found");

  const sections = await prisma.generationSection.findMany({
    where: { projectId },
    orderBy: { sortOrder: "asc" },
  });

  const doneCount = sections.filter((s) => s.status === "done" && (s.content?.length ?? 0) > 80).length;
  const resume = doneCount > 0 && doneCount < sections.length;

  await prisma.generationProject.update({
    where: { id: projectId },
    data: {
      status: "writing",
      progress: resume ? Math.max(30, 30 + Math.round((doneCount / sections.length) * 45)) : 30,
      errorText: null,
    },
  });
  await logGen(projectId, "writing", resume ? "resumed" : "started");

  const total = sections.length;
  for (let i = 0; i < total; i++) {
    const sec = sections[i];
    if (sec.status === "done" && (sec.content?.length ?? 0) > 80) {
      continue;
    }
    await writeSection(sec.id);
    const pct = 30 + Math.round(((i + 1) / total) * 45);
    await prisma.generationProject.update({ where: { id: projectId }, data: { progress: pct } });
  }

  await prisma.generationProject.update({
    where: { id: projectId },
    data: { status: "fact_check", progress: 78 },
  });
  await logGen(projectId, "fact_check", "started");

  for (const sec of sections) {
    const ok = await auditSectionStrict(sec.id);
    if (!ok && env.genMaxRetries > 0) {
      await writeSection(sec.id);
      await auditSectionStrict(sec.id);
    }
  }

  await sanitizeAllSections(projectId);
  await ensureSectionDepth(projectId);
  await sanitizeAllSections(projectId);
  await enforceQualityBeforeExport(projectId);
  await runApPass(projectId);
  await finalizeExports(projectId);
}

export async function updateProjectOutline(projectId: string, outline: VkrOutline) {
  await saveOutline(projectId, outline);
  await syncSectionsFromOutline(projectId, outline);
}
