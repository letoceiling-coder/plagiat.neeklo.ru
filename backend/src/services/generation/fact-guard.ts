import { getVerifiedSources } from "./source-research";
import {
  extractResearchObjectRobust,
  polishAcademicStyle,
  stripAiCliches,
  stripForeignCompanies,
} from "./empirical-guard";
import { finalizeSectionText } from "./text-cleanup";

/** Предложения с цифрами или фамилиями должны иметь опору в excerpt источников */
export async function strictFactGuard(
  projectId: string,
  text: string
): Promise<{ ok: boolean; cleaned: string; removed: number }> {
  const sources = await getVerifiedSources(projectId);
  const excerpts = sources
    .map((s) => `${s.title} ${s.parsedExcerpt ?? ""} ${s.authors.join(" ")}`)
    .join("\n")
    .toLowerCase();

  if (!excerpts.trim()) return { ok: true, cleaned: text, removed: 0 };

  const sentences = text.split(/(?<=[.!?…])\s+/).filter((s) => s.trim().length > 8);
  const kept: string[] = [];
  let removed = 0;

  for (const sentence of sentences) {
    if (needsGrounding(sentence) && !isGrounded(sentence, excerpts)) {
      removed++;
      continue;
    }
    kept.push(sentence);
  }

  const cleaned = kept.join(" ").trim();
  return { ok: removed === 0, cleaned: cleaned || text, removed };
}

function needsGrounding(sentence: string): boolean {
  if (/\d+[,.]?\d*\s*%/.test(sentence)) return true;
  if (/\b(млн|млрд|тыс\.?)\b/i.test(sentence) && /\d/.test(sentence)) return true;
  if (/\d{3,}/.test(sentence)) return true;
  if (PASSIVE_NEEDS_AUTHOR.test(sentence)) return true;
  return false;
}

const PASSIVE_NEEDS_AUTHOR =
  /\b(показано|отмечается|демонстрируется|установлено|выявлено)\b/i;

function isGrounded(sentence: string, corpus: string): boolean {
  const lower = sentence.toLowerCase();
  const nums = sentence.match(/\d+[,.]?\d*/g) ?? [];
  for (const n of nums) {
    const norm = n.replace(",", ".");
    if (n.length >= 2 && (corpus.includes(norm) || corpus.includes(n))) return true;
  }
  if (PASSIVE_NEEDS_AUTHOR.test(sentence)) {
    if (/[А-ЯЁ][а-яё]{2,}\s*\(\s*20\d{2}\s*\)/.test(sentence)) return true;
    if (/[А-ЯЁ][а-яё]{2,}\s+\(\d{4}\)/.test(sentence)) return true;
    return false;
  }
  const words = lower
    .replace(/[^\p{L}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length > 5);
  let hits = 0;
  for (const w of words.slice(0, 12)) {
    if (corpus.includes(w)) hits++;
  }
  return hits >= 2;
}

export async function applyStrictFactGuardToSection(
  projectId: string,
  sectionId: string,
  content: string
): Promise<string> {
  const prisma = (await import("../../lib/prisma")).default;
  const section = await prisma.generationSection.findUnique({
    where: { id: sectionId },
    include: { project: true },
  });

  let text = stripAiCliches(polishAcademicStyle(content));
  const researchObject = section ? extractResearchObjectRobust(section.project.topic) : null;
  if (researchObject && section && (section.chapterNum === 2 || section.chapterNum === 3)) {
    text = stripForeignCompanies(text, researchObject);
  }

  const { cleaned, removed } = await strictFactGuard(projectId, text);
  if (removed > 0) {
    await prisma.generationLog.create({
      data: {
        projectId,
        step: "fact_guard",
        status: "warning",
        message: `Раздел ${sectionId}: удалено ${removed} неподтверждённых предложений`,
      },
    });
  }
  return finalizeSectionText(cleaned, section?.title);
}
