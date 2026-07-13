// @ts-nocheck
import type { EvidencePackV2 } from "../shared/types/evidence-pack.types";
import type { PlanningContext, SectionPlan, VkrOutlineV2 } from "../shared/types/planning.types";
import { SECTION_GOALS } from "./planning-constants";

const pagesToWords = (p: number) => Math.round(p * 450);

function pickClaims(pack: EvidencePackV2 | null, sectionNum: string, limit = 4): string[] {
  if (!pack) return [];
  const idx = parseInt(sectionNum.split(".")[1] ?? "1", 10) - 1;
  const chunk = Math.ceil(pack.claims.length / 3);
  return pack.claims.slice(idx * chunk, idx * chunk + chunk).map((c) => c.text).slice(0, limit);
}

function pickConcepts(pack: EvidencePackV2 | null, ctx: PlanningContext, limit = 4): string[] {
  const fromPack = pack?.concepts.map((c) => c.label) ?? [];
  const fromCtx = ctx.concepts.slice(0, limit).map((c) => c.label);
  return [...new Set([...fromPack, ...fromCtx])].slice(0, limit);
}

function pickEntities(pack: EvidencePackV2 | null, ctx: PlanningContext, limit = 4): string[] {
  const fromPack = pack?.entities.map((e) => e.label) ?? [];
  const fromCtx = ctx.entities.slice(0, limit).map((e) => e.label);
  return [...new Set([...fromPack, ...fromCtx])].slice(0, limit);
}

function pickCitations(pack: EvidencePackV2 | null, limit = 5): string[] {
  if (!pack) return [];
  return pack.citations.map((c) => `${c.label} ${c.title.slice(0, 60)}`).slice(0, limit);
}

export function buildSectionPlan(
  section: { number: string; title: string; targetPages: number },
  chapterNum: number,
  ctx: PlanningContext,
  chapterPack: EvidencePackV2 | null
): SectionPlan {
  const goal = SECTION_GOALS[section.number] ?? `Раскрыть содержание раздела ${section.number}`;
  const scope = [
    `Раздел ${section.number} главы ${chapterNum}`,
    ctx.card.subject ? `Предмет: ${ctx.card.subject}` : null,
    ctx.card.object && chapterNum >= 2 ? `Объект: ${ctx.card.object}` : null,
  ]
    .filter(Boolean)
    .join(". ");

  const expectedClaims = pickClaims(chapterPack, section.number);
  const expectedEvidencePacks = chapterPack ? [chapterPack.packKey] : [];
  if (ctx.topicPack) expectedEvidencePacks.push(ctx.topicPack.packKey);

  const expectedTables =
    chapterNum === 2 && section.number.endsWith(".1")
      ? [{ caption: `Показатели ${ctx.card.object ?? "объекта"}`, purpose: "Систематизация аналитических данных" }]
      : chapterNum === 3 && section.number.endsWith(".3")
        ? [{ caption: "Оценка эффективности мероприятий", purpose: "Сравнение показателей до/после" }]
        : [];

  const expectedFigures =
    chapterNum === 1 && section.number.endsWith(".2")
      ? [{ kind: "diagram" as const, caption: "Классификация предмета исследования", purpose: "Структурирование теоретического материала" }]
      : chapterNum === 2 && section.number.endsWith(".3")
        ? [{ kind: "chart" as const, caption: "Динамика ключевых показателей", purpose: "Визуализация проблем" }]
        : [];

  return {
    sectionNum: section.number,
    title: section.title,
    goal,
    scope,
    expectedClaims,
    expectedEvidencePacks,
    expectedConcepts: pickConcepts(chapterPack, ctx),
    expectedEntities: pickEntities(chapterPack, ctx),
    expectedCitations: pickCitations(chapterPack),
    expectedTables,
    expectedFigures,
    expectedConclusion: `Выводы по разделу ${section.number}: ${goal.toLowerCase()}`,
    targetWords: pagesToWords(section.targetPages),
  };
}

export function buildIntroSectionPlan(ctx: PlanningContext, outline: VkrOutlineV2): SectionPlan {
  return {
    sectionNum: "0",
    title: outline.introduction.title,
    goal: "Обосновать актуальность, цель, задачи и методы исследования",
    scope: `Тема: ${ctx.topic}. Цель: ${ctx.card.goal}`,
    expectedClaims: ctx.card.tasks.slice(0, 3),
    expectedEvidencePacks: ctx.topicPack ? [ctx.topicPack.packKey] : [],
    expectedConcepts: ctx.card.keyConcepts.slice(0, 5),
    expectedEntities: ctx.entities.slice(0, 3).map((e) => e.label),
    expectedCitations: ctx.topicPack?.citations.map((c) => c.label).slice(0, 5) ?? [],
    expectedTables: [],
    expectedFigures: [],
    expectedConclusion: "Структура работы и положения, выносимые на защиту",
    targetWords: pagesToWords(outline.introduction.targetPages),
  };
}

export function buildConclusionSectionPlan(ctx: PlanningContext, outline: VkrOutlineV2): SectionPlan {
  return {
    sectionNum: "Z",
    title: outline.conclusion.title,
    goal: "Обобщить результаты по главам и подтвердить достижение цели",
    scope: ctx.card.expectedResults.join("; ") || ctx.card.goal,
    expectedClaims: ctx.card.expectedResults.slice(0, 4),
    expectedEvidencePacks: ctx.evidencePacks.filter((p) => p.packType === "chapter").map((p) => p.packKey),
    expectedConcepts: ctx.card.keyConcepts.slice(0, 4),
    expectedEntities: ctx.entities.slice(0, 4).map((e) => e.label),
    expectedCitations: [],
    expectedTables: [],
    expectedFigures: [],
    expectedConclusion: "Итоговые выводы и практическая значимость",
    targetWords: pagesToWords(outline.conclusion.targetPages),
  };
}
