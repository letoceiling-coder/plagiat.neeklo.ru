import prisma from "../../lib/prisma";
import { rewriteDocument } from "../rewrite";
import { analyzeOriginalityForGeneration } from "../antiplagiat/originality-analyzer";
import { logGen } from "./source-research";
import { recordGenUsage } from "./usage-tracker";
import { finalizeSectionText } from "./text-cleanup";
import { stripApBannedPhrases, countApBannedHits } from "./ap-banned-phrases";
import { stripAiCliches, polishAcademicStyle, stripWeakEmpiricalSentences } from "./empirical-guard";
import type { DocBlock } from "../extract";

function countWords(text: string): number {
  return text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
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

async function deaiSection(
  projectId: string,
  sectionId: string,
  content: string,
  title?: string | null
): Promise<string> {
  const pre = stripApBannedPhrases(
    stripWeakEmpiricalSentences(stripAiCliches(polishAcademicStyle(content)))
  );
  const blocks = sectionToBlocks(pre);
  if (!blocks.length) return content;

  const rewritten = await rewriteDocument(blocks, "full", undefined, {
    onUsage: async (model, usage) => {
      await recordGenUsage(projectId, model, "rewrite", usage);
    },
  });

  const newText = rewritten.blocks.map((b) => b.text).join("\n\n");
  const finalized = finalizeSectionText(stripApBannedPhrases(newText), title ?? undefined);

  const oldWords = countWords(content);
  const newWords = countWords(finalized);
  if (finalized.trim() && newWords >= Math.max(120, Math.round(oldWords * 0.9))) {
    return finalized;
  }
  await logGen(projectId, "anti_ai", "kept_original", `${title ?? sectionId}: rewrite shrank ${oldWords} -> ${newWords} words`);
  return content;
}

/** Anti-AI + anti-template pass перед AP-check */
export async function runAntiAiPass(projectId: string): Promise<number> {
  await logGen(projectId, "anti_ai", "started");

  const sections = await prisma.generationSection.findMany({
    where: { projectId, kind: { not: "bibliography" } },
    orderBy: { sortOrder: "asc" },
  });

  let updated = 0;

  for (const sec of sections) {
    if (!sec.content || sec.content.length < 80) continue;

    const h = analyzeOriginalityForGeneration({ text: sec.content });
    const apHits = countApBannedHits(sec.content);
    const isStructural =
      sec.kind === "introduction" || sec.kind === "conclusion" || sec.kind === "chapter_summary";

    const structuralNeedsDeai =
      isStructural &&
      (apHits >= 1 || h.details.aiMarkers > 0.8 || h.details.cliche > 1.4 || h.details.template > 0.6);

    const needsDeai =
      structuralNeedsDeai ||
      apHits >= 2 ||
      h.details.aiMarkers > 1.5 ||
      h.details.cliche > 2.5 ||
      h.details.template > 1;

    if (!needsDeai) continue;

    const newContent = await deaiSection(projectId, sec.id, sec.content, sec.title);
    if (newContent !== sec.content) {
      await prisma.generationSection.update({
        where: { id: sec.id },
        data: { content: newContent },
      });
      updated++;
    }
  }

  await logGen(projectId, "anti_ai", "success", `Обработано разделов: ${updated}`);
  return updated;
}
