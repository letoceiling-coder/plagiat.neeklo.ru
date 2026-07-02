import { env } from "../../config/env";
import prisma from "../../lib/prisma";
import { chatCompletion } from "./llm";
import { logGen } from "./source-research";
import { getVerifiedSources } from "./source-research";
import { VKR_OUTLINE_TEMPLATE, type VkrOutline } from "./types";

export async function generateOutline(projectId: string, topic: string, domain: string) {
  await logGen(projectId, "outline", "started");
  const sources = await getVerifiedSources(projectId);
  const sourceBrief = sources.slice(0, 40).map((s, i) => {
    const auth = s.authors.length ? s.authors.join(", ") + ". " : "";
    return `${i + 1}. ${auth}${s.title} (${s.year ?? "б.г."}) [${s.provider}]`;
  }).join("\n");

  const template = VKR_OUTLINE_TEMPLATE;
  const raw = await chatCompletion(
    env.genModelPlan,
    [
      {
        role: "system",
        content: [
          "Ты научный руководитель. Адаптируй структуру ВКР под тему.",
          "Верни ТОЛЬКО JSON без markdown.",
          "Сохрани 3 главы, по 3 раздела в каждой, выводы по главам, введение и заключение.",
          "Глава 1 — теория. Глава 2 — анализ объекта из темы (компании). Глава 3 — рекомендации для того же объекта.",
          "В гл. 2–3 названия разделов должны явно ссылаться на объект исследования из темы, не на «другие предприятия».",
          "Не добавляй источники, которых нет в списке.",
          `Схема: ${JSON.stringify(template)}`,
        ].join("\n"),
      },
      {
        role: "user",
        content: [
          `Тема: «${topic}»`,
          `Область: ${domain}`,
          `Целевой объём: 65 страниц`,
          "",
          "Проверенные источники:",
          sourceBrief || "источники уточняются",
          "",
          "Верни адаптированный JSON-план.",
        ].join("\n"),
      },
    ],
    { temperature: 0.35, maxTokens: 4096, json: true, projectId, purpose: "plan" }
  );

  let outline: VkrOutline;
  try {
    outline = JSON.parse(raw) as VkrOutline;
    outline.bibliography = outline.bibliography ?? template.bibliography;
    outline.bibliography.minSources = Math.max(40, outline.bibliography.minSources ?? 40);
  } catch {
    outline = adaptTemplate(topic, template);
  }
  outline = normalizeOutline(outline, topic, domain);

  await prisma.generationProject.update({
    where: { id: projectId },
    data: {
      outlineJson: outline as object,
      outlineVersion: { increment: 1 },
      status: "plan_ready",
      progress: 25,
    },
  });
  await logGen(projectId, "outline", "success");
  return outline;
}

function adaptTemplate(topic: string, t: VkrOutline): VkrOutline {
  const short = topic.slice(0, 80);
  return {
    ...t,
    chapters: t.chapters.map((ch) => ({
      ...ch,
      title: ch.title.replace("исследования", `«${short}»`),
    })),
  };
}

function normalizeOutline(outline: VkrOutline, topic: string, domain: string): VkrOutline {
  if (domain === "legaltech") return legalTechOutline(outline);
  return {
    ...outline,
    chapters: outline.chapters.map((chapter) => ({
      ...chapter,
      title: cleanTitle(chapter.title, topic),
      sections: chapter.sections.map((section) => ({
        ...section,
        title: cleanTitle(section.title, topic),
      })),
    })),
  };
}

function cleanTitle(title: string, topic: string): string {
  const cleaned = title.replace(/\s+/g, " ").trim();
  if (cleaned.length <= 115 && !/предмет[а]?\s+исследования|объект[а]?\s+исследования/i.test(cleaned)) {
    return cleaned;
  }
  const shortTopic = topic.replace(/[«»"]/g, "").slice(0, 90).replace(/\s+\S*$/, "");
  return `Анализ темы: ${shortTopic}`;
}

function legalTechOutline(outline: VkrOutline): VkrOutline {
  return {
    ...outline,
    introduction: { ...outline.introduction, title: "Введение" },
    chapters: [
      {
        number: 1,
        title: "Глава 1. Теоретико-методологические основы разработки ИИ-систем для подготовки юридических документов",
        targetPages: outline.chapters[0]?.targetPages ?? 25,
        sections: [
          {
            number: "1.1",
            title: "Понятие, функции и архитектурные особенности ИИ-систем в юридической деятельности",
            targetPages: outline.chapters[0]?.sections[0]?.targetPages ?? 8,
          },
          {
            number: "1.2",
            title: "Нормативно-правовые требования к автоматизации подготовки юридических документов",
            targetPages: outline.chapters[0]?.sections[1]?.targetPages ?? 8,
          },
          {
            number: "1.3",
            title: "Методика проектирования и оценки ИИ-системы подготовки юридических документов",
            targetPages: outline.chapters[0]?.sections[2]?.targetPages ?? 8,
          },
        ],
        summaryTitle: "Выводы по главе 1",
      },
      {
        number: 2,
        title: "Глава 2. Анализ требований к системе автоматизации подготовки юридических документов",
        targetPages: outline.chapters[1]?.targetPages ?? 25,
        sections: [
          {
            number: "2.1",
            title: "Функциональные требования к подготовке договоров, претензий и исковых документов",
            targetPages: outline.chapters[1]?.sections[0]?.targetPages ?? 8,
          },
          {
            number: "2.2",
            title: "Анализ данных, шаблонов и сценариев работы пользователей юридической ИИ-системы",
            targetPages: outline.chapters[1]?.sections[1]?.targetPages ?? 9,
          },
          {
            number: "2.3",
            title: "Проблемы качества, безопасности и правовой корректности автоматизированной подготовки документов",
            targetPages: outline.chapters[1]?.sections[2]?.targetPages ?? 8,
          },
        ],
        summaryTitle: "Выводы по главе 2",
      },
      {
        number: 3,
        title: "Глава 3. Разработка проектных решений для ИИ-системы подготовки юридических документов",
        targetPages: outline.chapters[2]?.targetPages ?? 25,
        sections: [
          {
            number: "3.1",
            title: "Архитектура и модули ИИ-системы подготовки юридических документов",
            targetPages: outline.chapters[2]?.sections[0]?.targetPages ?? 9,
          },
          {
            number: "3.2",
            title: "Механизм внедрения, тестирования и контроля качества юридических документов",
            targetPages: outline.chapters[2]?.sections[1]?.targetPages ?? 8,
          },
          {
            number: "3.3",
            title: "Оценка эффективности и рисков внедрения ИИ-системы в юридический документооборот",
            targetPages: outline.chapters[2]?.sections[2]?.targetPages ?? 8,
          },
        ],
        summaryTitle: "Выводы по главе 3",
      },
    ],
    conclusion: { ...outline.conclusion, title: "Заключение" },
    bibliography: { ...outline.bibliography, title: "Список использованных источников", minSources: Math.max(40, outline.bibliography.minSources ?? 40) },
  };
}

export async function saveOutline(projectId: string, outline: VkrOutline) {
  await prisma.generationProject.update({
    where: { id: projectId },
    data: {
      outlineJson: outline as object,
      outlineVersion: { increment: 1 },
      status: "plan_ready",
    },
  });
}

export function outlineToSections(outline: VkrOutline) {
  const items: Array<{
    kind: string;
    chapterNum: number | null;
    sectionNum: number | null;
    sortOrder: number;
    title: string;
    targetWords: number;
  }> = [];
  let order = 0;
  const pagesToWords = (p: number) => Math.round(p * 450);

  items.push({
    kind: "introduction",
    chapterNum: null,
    sectionNum: null,
    sortOrder: order++,
    title: outline.introduction.title,
    targetWords: pagesToWords(outline.introduction.targetPages),
  });

  for (const ch of outline.chapters) {
    for (const sec of ch.sections) {
      items.push({
        kind: "section",
        chapterNum: ch.number,
        sectionNum: parseInt(sec.number.split(".")[1] || "0", 10) || null,
        sortOrder: order++,
        title: `${sec.number} ${sec.title}`,
        targetWords: pagesToWords(sec.targetPages),
      });
    }
    items.push({
      kind: "chapter_summary",
      chapterNum: ch.number,
      sectionNum: null,
      sortOrder: order++,
      title: ch.summaryTitle,
      targetWords: pagesToWords(1.5),
    });
  }

  items.push({
    kind: "conclusion",
    chapterNum: null,
    sectionNum: null,
    sortOrder: order++,
    title: outline.conclusion.title,
    targetWords: pagesToWords(outline.conclusion.targetPages),
  });

  items.push({
    kind: "bibliography",
    chapterNum: null,
    sectionNum: null,
    sortOrder: order++,
    title: outline.bibliography.title,
    targetWords: 800,
  });

  return items;
}

export async function syncSectionsFromOutline(projectId: string, outline: VkrOutline) {
  await prisma.generationSection.deleteMany({ where: { projectId } });
  const items = outlineToSections(outline);
  for (const it of items) {
    await prisma.generationSection.create({
      data: { projectId, ...it },
    });
  }
}
