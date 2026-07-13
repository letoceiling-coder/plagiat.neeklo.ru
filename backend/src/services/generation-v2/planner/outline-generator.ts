// @ts-nocheck
import type { PlanningContext, VkrOutlineV2 } from "../shared/types/planning.types";
import { VKR_OUTLINE_TEMPLATE_V2 } from "./planning-constants";

function shortLabel(text: string, max = 90): string {
  const t = text.replace(/[«»"]/g, "").trim();
  if (t.length <= max) return t;
  return t.slice(0, max).replace(/\s+\S*$/, "");
}

function injectObject(title: string, object: string | null, topic: string): string {
  const ref = object ?? shortLabel(topic, 60);
  if (/объект/i.test(title)) return title.replace(/объекта исследования/i, `«${ref}»`);
  if (/предмет/i.test(title)) return title.replace(/предмета исследования/i, `«${ref}»`);
  return title;
}

export function generateOutline(ctx: PlanningContext): VkrOutlineV2 {
  const template = JSON.parse(JSON.stringify(VKR_OUTLINE_TEMPLATE_V2)) as VkrOutlineV2;
  const objectRef = ctx.card.object ?? shortLabel(ctx.topic, 70);
  const subjectRef = ctx.card.subject ?? shortLabel(ctx.topic, 70);

  template.chapters = template.chapters.map((ch) => ({
    ...ch,
    title:
      ch.number === 1
        ? `Глава 1. Теоретико-методологические основы ${subjectRef ? `«${shortLabel(subjectRef, 50)}»` : "исследования"}`
        : ch.number === 2
          ? `Глава 2. Анализ ${objectRef ? `«${shortLabel(objectRef, 50)}»` : "объекта исследования"}`
          : `Глава 3. Рекомендации и совершенствование ${objectRef ? `«${shortLabel(objectRef, 50)}»` : "деятельности"}`,
    sections: ch.sections.map((sec) => ({
      ...sec,
      title: injectObject(sec.title, ctx.card.object, ctx.topic),
    })),
  }));

  if (ctx.card.domain === "legaltech" || ctx.domain === "legaltech") {
    template.chapters[0]!.title = "Глава 1. Теоретико-методологические основы правовых ИИ-систем";
    template.chapters[1]!.title = "Глава 2. Анализ требований к автоматизации юридических процессов";
    template.chapters[2]!.title = "Глава 3. Проектные решения для юридической ИИ-системы";
  }

  template.bibliography.minSources = Math.max(40, ctx.sources.length);
  template.version = 1;
  template.approvedAt = null;

  return template;
}
