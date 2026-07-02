import prisma from "../../lib/prisma";
import { finalizeSectionText } from "./text-cleanup";
import { stripApBannedPhrases } from "./ap-banned-phrases";
import { stripWeakEmpiricalSentences, stripAiCliches, polishAcademicStyle } from "./empirical-guard";

/** Санитизация всех разделов перед AP-pass и экспортом */
export async function sanitizeAllSections(projectId: string): Promise<number> {
  const sections = await prisma.generationSection.findMany({
    where: { projectId, kind: { not: "bibliography" } },
  });

  let updated = 0;
  for (const sec of sections) {
    if (!sec.content) continue;
    const cleaned = finalizeSectionText(
      stripApBannedPhrases(
        stripWeakEmpiricalSentences(stripAiCliches(polishAcademicStyle(sec.content)))
      ),
      sec.title
    );
    if (cleaned !== sec.content) {
      await prisma.generationSection.update({
        where: { id: sec.id },
        data: { content: cleaned },
      });
      updated++;
    }
  }
  return updated;
}
