import prisma from "../../lib/prisma";

import { logger } from "../../lib/logger";

import { storage } from "../storage";

import { extractDocument } from "../extract";

import { rewriteDocument } from "../rewrite";

import { runAntiplagiatCheck, SERVICE_LABEL } from "../antiplagiat";

import {

  analyzeOriginality,

  analyzeOriginalityForGeneration,

  sectionsNeedingRewrite,

} from "../antiplagiat/originality-analyzer";

import { getSetting } from "../settings.service";

import { buildSynergyDocx } from "./synergy-docx";

import { buildPreviewHtml } from "./preview-html";

import { htmlToPdf } from "./pdf-export";

import { logGen, getVerifiedSources } from "./source-research";

import { markGenCompleted } from "./timing-tracker";

import { recordGenUsage } from "./usage-tracker";

import { sanitizeAllSections } from "./section-sanitize";

import { runAntiAiPass } from "./anti-ai-pass";

import { finalizeSectionText } from "./text-cleanup";

import { countApBannedHits } from "./ap-banned-phrases";

import { containsMojibakeText } from "./mojibake";

function assertNoMojibakeInGeneratedDoc(projectId: string, text: string) {
  if (!containsMojibakeText(text)) return;
  const compact = text.replace(/\s+/g, " ");
  const markers = ["\u0420", "\u0421", "\u0412", "\u0432"];
  const firstMarker = markers
    .map((m) => compact.indexOf(m))
    .filter((i) => i >= 0)
    .sort((a, b) => a - b)[0] ?? 0;
  const snippet = compact.slice(Math.max(0, firstMarker - 80), firstMarker + 180);
  throw new Error(`[gen] mojibake guard failed for ${projectId}: ${snippet}`);
}

import type { DocBlock } from "../extract";
import { enforceQualityBeforeExport } from "./quality-gate";


async function getBodyText(projectId: string): Promise<string> {

  const sections = await prisma.generationSection.findMany({

    where: { projectId, kind: { not: "bibliography" } },

    orderBy: { sortOrder: "asc" },

  });

  return sections

    .map((s) => s.content?.trim())

    .filter(Boolean)

    .join("\n\n");

}



async function getSourceCorpus(projectId: string): Promise<string[]> {

  const sources = await getVerifiedSources(projectId);

  return sources

    .map((s) => `${s.title} ${s.parsedExcerpt ?? ""} ${s.authors.join(" ")}`)

    .filter((t) => t.trim().length > 20);

}



function sectionToBlocks(content: string): DocBlock[] {
  return content

    .split(/\n\n+/)

    .map((t) => t.trim())

    .filter((t) => t.length > 20)

    .map((text) => ({

      type: "paragraph" as const,

      text,

      protectedBlock: false,

    }));

}

function countWords(text: string): number {
  return text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
}

async function rewriteSectionContent(

  projectId: string,

  sectionId: string,

  content: string,

  mode: "uniqueness" | "full" | "deai" = "full"

): Promise<string> {

  const blocks = sectionToBlocks(content);

  if (!blocks.length) return content;



  const rewritten = await rewriteDocument(blocks, mode, undefined, {

    onUsage: async (model, usage) => {

      await recordGenUsage(projectId, model, "rewrite", usage);

    },

  });



  const section = await prisma.generationSection.findUnique({ where: { id: sectionId } });

  const newText = rewritten.blocks.map((b) => b.text).join("\n\n");

  const finalized = finalizeSectionText(newText, section?.title);



  if (finalized.trim() && countWords(finalized) >= Math.max(120, Math.round(countWords(content) * 0.85))) {
    return finalized;

  }

  return content;

}



function pickSectionsForRewrite(

  sections: Array<{

    id: string;

    content: string | null;

    kind: string;

    title: string;

  }>,

  sourceTexts: string[],

  target: number,

  iter: number

) {

  const withContent = sections.filter((s): s is typeof s & { content: string } =>

    Boolean(s.content && s.content.length > 80)

  );



  const hotIds = new Set(

    sectionsNeedingRewrite(

      withContent.map((s) => ({ id: s.id, content: s.content })),

      sourceTexts,

      iter >= 2 ? 6 : 8

    )

  );



  const structural = withContent.filter(

    (s) =>

      s.kind === "introduction" ||

      s.kind === "conclusion" ||

      s.kind === "chapter_summary"

  );



  const clicheHot = withContent.filter((s) => {

    const strict = analyzeOriginality({ text: s.content, sourceTexts });

    const apHits = countApBannedHits(s.content);

    return (

      strict.originality < target ||

      apHits >= 2 ||

      strict.details.cliche > 2 ||

      strict.details.aiMarkers > 2 ||

      strict.details.template > 1.5

    );

  });



  if (iter >= 1 && structural.length) {

    return sections.filter(

      (s) =>

        structural.some((x) => x.id === s.id) ||

        hotIds.has(s.id) ||

        clicheHot.some((x) => x.id === s.id)

    );

  }



  if (hotIds.size > 0) {

    return sections.filter((s) => hotIds.has(s.id));

  }

  if (clicheHot.length > 0) return clicheHot;

  return sections.filter((s) => (s.content?.length ?? 0) > 200);

}



/** Проверка уникальности и рерайт до целевого порога (как Antiplagiat: без библиографии) */

export async function runApPass(projectId: string): Promise<number> {

  await prisma.generationProject.update({

    where: { id: projectId },

    data: { status: "ap_check", progress: 90 },

  });

  await logGen(projectId, "ap_check", "started");



  await sanitizeAllSections(projectId);

  await runAntiAiPass(projectId);



  const target = Number(await getSetting("target_uniqueness")) || 82;

  const maxIter = Math.max(3, Number(await getSetting("rewrite_max_iterations")) || 5);

  const sourceTexts = await getSourceCorpus(projectId);

  let score = 0;
  let heuristicScore = 0;
  let strictScore = 0;



  for (let iter = 0; iter <= maxIter; iter++) {

    const docx = await buildSynergyDocx(projectId);

    const fileName = "vkr_generated.docx";

    const bodyText = await getBodyText(projectId);



    const heuristic = analyzeOriginalityForGeneration({ text: bodyText, sourceTexts });

    const strict = analyzeOriginality({ text: bodyText, sourceTexts });

    heuristicScore = heuristic.originality;

    strictScore = strict.originality;



    await logGen(

      projectId,

      "ap_heuristic",

      "info",

      `Оригинальность ~${heuristic.originality}% (строгая ${strict.originality}%, overlap ${strict.details.sourceOverlap}%)`

    );



    const doc = await extractDocument(docx, "docx");
    assertNoMojibakeInGeneratedDoc(projectId, doc.text);

    const check = await runAntiplagiatCheck({

      text: bodyText || doc.text,

      blocks: doc.blocks.filter((b) => !/список\s+(использован|литератур)/i.test(b.text)),

      fileBuffer: docx,

      fileName,

      phase: iter === 0 ? "before" : "after",

    });



    score = Math.min(check.originality, strict.originality);

    const stopScore = Math.max(check.originality, strict.originality * 0.92);



    await logGen(

      projectId,

      "ap_check",

      "success",

      `Итерация ${iter}: AP ${check.originality}% / строгая ${strict.originality}% → итог ${score}%`

    );



    if (stopScore >= target || iter >= maxIter) break;



    const sections = await prisma.generationSection.findMany({

      where: { projectId, kind: { not: "bibliography" } },

      orderBy: { sortOrder: "asc" },

    });



    const toRewrite = pickSectionsForRewrite(sections, sourceTexts, target, iter);

    const rewriteMode = iter >= 1 ? "full" : "uniqueness";



    for (const sec of toRewrite) {

      if (!sec.content || sec.content.length < 80) continue;

      const newContent = await rewriteSectionContent(

        projectId,

        sec.id,

        sec.content,

        rewriteMode

      );

      if (newContent !== sec.content) {

        await prisma.generationSection.update({

          where: { id: sec.id },

          data: { content: newContent },

        });

      }

    }



    if (iter >= 1) {

      await sanitizeAllSections(projectId);

    }

  }



  const apPassed = score >= target;



  const project = await prisma.generationProject.findUnique({ where: { id: projectId } });

  const prevMeta = (project?.metadata as Record<string, unknown> | null) ?? {};



  await prisma.generationProject.update({

    where: { id: projectId },

    data: {

      scoreAp: score,

      metadata: {

        ...prevMeta,

        apPassed,

        apTarget: target,

        apHeuristic: heuristicScore,

        apStrict: strictScore,

        apProvider: SERVICE_LABEL,

      },

      errorText: apPassed

        ? null

        : `Оригинальность ${score.toFixed(1)}% ниже порога ${target}%. Рекомендуется ручная доработка.`,

    },

  });



  if (!apPassed) {

    await logGen(

      projectId,

      "ap_check",

      "warning",

      `Не достигнут порог ${target}% (фактически ${score.toFixed(1)}%)`

    );

  }



  await prisma.generationProject.update({

    where: { id: projectId },

    data: { status: "exporting", progress: 95 },

  });

  await logGen(projectId, "export", "started");



  return score;

}



export async function finalizeExports(projectId: string) {
  await sanitizeAllSections(projectId);

  const quality = await enforceQualityBeforeExport(projectId);
  if (!quality.ok) {
    const message = quality.issues
      .filter((i) => i.severity === "error")
      .map((i) => i.message)
      .join(" ");
    await prisma.generationProject.update({
      where: { id: projectId },
      data: {
        status: "error",
        errorText: `Документ не прошёл финальный контроль качества. ${message}`,
        progress: 95,
      },
    });
    throw new Error(`Generation quality gate failed: ${message}`);
  }


  const html = await buildPreviewHtml(projectId);

  const docx = await buildSynergyDocx(projectId);
  const exportedDoc = await extractDocument(docx, "docx");
  assertNoMojibakeInGeneratedDoc(projectId, exportedDoc.text);

  const docxKey = `generation/${projectId}/work.docx`;

  await storage.save(docx, docxKey);



  let pdfKey: string | null = null;

  try {

    const pdf = await htmlToPdf(html);

    pdfKey = `generation/${projectId}/work.pdf`;

    await storage.save(pdf, pdfKey);

  } catch (e) {

    await logGen(projectId, "pdf", "error", e instanceof Error ? e.message : "pdf failed");

  }



  await prisma.generationProject.update({

    where: { id: projectId },

    data: {

      previewHtml: html,

      docxUrl: docxKey,

      pdfUrl: pdfKey,

      status: "done",

      progress: 100,

    },

  });

  await logGen(projectId, "export", "success");

  await markGenCompleted(projectId);

  logger.info(`[gen] project ${projectId} завершён`);

}


