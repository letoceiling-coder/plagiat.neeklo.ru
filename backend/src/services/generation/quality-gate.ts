import prisma from "../../lib/prisma";
import { env } from "../../config/env";
import { chatCompletion } from "./llm";
import { COMPLIANCE } from "./compliance-spec";
import { finalizeSectionText } from "./text-cleanup";
import { sanitizeAllSections } from "./section-sanitize";
import { getVerifiedSources, logGen } from "./source-research";
import { extractTopicKeywords, topicRelevanceScore } from "./source-relevance";

const LEAK_RE = /FIGURES_JSON|SourceRef|sourceRef|```|\[\s*\{|\}\s*\]|РАБОТА ЗАВЕРШЕНА|\bjson\b/i;

type SectionRow = {
  id: string;
  kind: string;
  title: string;
  content: string | null;
  targetWords: number;
  chapterNum: number | null;
  sortOrder: number;
};

type FigureRow = {
  id?: string;
  kind: string;
  caption: string;
  sectionId: string | null;
  dataJson: unknown;
};

export interface QualityIssue {
  code: string;
  severity: "error" | "warning";
  message: string;
}

export interface QualityReport {
  ok: boolean;
  words: number;
  bodyWords: number;
  sources: number;
  relevantSources: number;
  tables: number;
  sections: number;
  issues: QualityIssue[];
}

export function countWords(text: string): number {
  return text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
}

function sectionMinWords(section: SectionRow): number {
  if (section.kind === "bibliography") return 0;
  if (section.kind === "introduction" || section.kind === "conclusion") return 650;
  if (section.kind === "chapter_summary") return 280;
  return Math.min(900, Math.max(650, Math.round(section.targetWords * 0.22)));
}

function sourceBrief(
  sources: Array<{ title: string; authors: string[]; year: number | null; parsedExcerpt: string | null }>
): string {
  return sources
    .slice(0, 18)
    .map((s, i) => {
      const authors = s.authors.length ? `${s.authors.join(", ")}. ` : "";
      const excerpt = s.parsedExcerpt ? `\nФрагмент: ${s.parsedExcerpt.slice(0, 700)}` : "";
      return `${i + 1}. ${authors}${s.title}. ${s.year ?? "б.г."}${excerpt}`;
    })
    .join("\n");
}

function lowerText(value: string | null | undefined): string {
  return (value ?? "").toLowerCase().replace(/\s+/g, " ");
}

function hasAny(text: string, patterns: RegExp[]): boolean {
  return patterns.some((re) => re.test(text));
}

function sectionTopicHits(section: SectionRow, keywords: string[]): number {
  const text = lowerText(`${section.title} ${section.content ?? ""}`);
  return keywords.filter((k) => k.length >= 4 && text.includes(k.toLowerCase())).length;
}

function domainMarkers(domain: string | null | undefined) {
  if (domain === "it" || domain === "legaltech") {
    return {
      chapter2: [
        /требован/i,
        /пользовател/i,
        /сценари/i,
        /данн/i,
        /процесс/i,
        /ограничен/i,
        /безопасн/i,
      ],
      chapter3: [
        /архитектур/i,
        /модул/i,
        /\bapi\b/i,
        /баз[аы]\s+данн/i,
        /интерфейс/i,
        /тест/i,
        /внедрен/i,
      ],
    };
  }
  if (domain === "management" || domain === "economics") {
    return {
      chapter2: [/организац/i, /показател/i, /динамик/i, /анализ/i, /проблем/i, /конкурент/i],
      chapter3: [/мероприяти/i, /эффективн/i, /затрат/i, /экономическ/i, /внедрен/i, /риск/i],
    };
  }
  if (domain === "law") {
    return {
      chapter2: [/практик/i, /судебн/i, /норматив/i, /правопримен/i, /проблем/i],
      chapter3: [/предлож/i, /совершенств/i, /механизм/i, /риск/i, /эффект/i],
    };
  }
  return {
    chapter2: [/анализ/i, /проблем/i, /оценк/i, /практик/i],
    chapter3: [/предлож/i, /разработ/i, /внедрен/i, /эффективн/i],
  };
}

function figureDataShape(data: unknown): { headers: string[]; rows: string[][] } {
  if (!data || typeof data !== "object") return { headers: [], rows: [] };
  const obj = data as { headers?: unknown; rows?: unknown };
  const headers = Array.isArray(obj.headers) ? obj.headers.map((h) => String(h ?? "").trim()).filter(Boolean) : [];
  const rows = Array.isArray(obj.rows)
    ? obj.rows
        .map((r) => (Array.isArray(r) ? r.map((c) => String(c ?? "").trim()) : [String(r ?? "").trim()]))
        .filter((r) => r.some(Boolean))
    : [];
  return { headers, rows };
}

function weakTableReason(fig: FigureRow): string | null {
  if (fig.kind !== "table") return null;
  const caption = lowerText(fig.caption);
  const { headers, rows } = figureDataShape(fig.dataJson);
  const headerText = lowerText(headers.join(" "));
  if (/^(сравнение подходов|сравнение подходов к разработке|матрица требований к системе|таблица)$/i.test(caption.trim())) {
    return "generic_caption";
  }
  if (headers.length < 2 || rows.length < 2) return "too_small";
  if (/автор/.test(headerText) && /подход/.test(headerText) && /особенност/.test(headerText)) {
    return "weak_author_approach_table";
  }
  return null;
}

function figureFullText(fig: FigureRow): string {
  const shape = figureDataShape(fig.dataJson);
  return lowerText(
    [
      fig.caption,
      shape.headers.join(" "),
      shape.rows.map((r) => r.join(" ")).join(" "),
      typeof fig.dataJson === "string" ? fig.dataJson : JSON.stringify(fig.dataJson ?? ""),
    ].join(" ")
  );
}

const PEDAGOGY_TOPIC_RE = /педагог|дошколь|детск|обучен|воспитан|посткросс|познавательн/i;
const PEDAGOGY_FOREIGN_ARTIFACT_RE =
  /веб-?прилож|api\b|frontend|backend|сервер|интерфейс|авторизац|аутентификац|баз[аы]\s+данн|заявк|техподдерж|техническ[а-я]+\s+поддержк|склад|crm\b|заказ|клиент|судебн|договор|иск\b|претенз/i;

function figureOffTopicReason(
  project: { topic: string; domain: string | null },
  fig: FigureRow
): string | null {
  const text = figureFullText(fig);
  const isPedagogy = project.domain === "pedagogy" || PEDAGOGY_TOPIC_RE.test(project.topic);
  if (isPedagogy && PEDAGOGY_FOREIGN_ARTIFACT_RE.test(text)) {
    return "foreign_domain_artifact";
  }
  return null;
}

async function removeOffTopicFigures(projectId: string): Promise<number> {
  const project = await prisma.generationProject.findUnique({
    where: { id: projectId },
    select: { topic: true, domain: true },
  });
  if (!project) return 0;

  const figures = await prisma.generationFigure.findMany({
    where: { projectId },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  const bad = figures.filter((fig) => figureOffTopicReason(project, fig));
  if (!bad.length) return 0;

  await prisma.generationFigure.deleteMany({ where: { id: { in: bad.map((f) => f.id) } } });
  const remaining = await prisma.generationFigure.findMany({
    where: { projectId },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  for (let i = 0; i < remaining.length; i++) {
    await prisma.generationFigure.update({
      where: { id: remaining[i].id },
      data: { number: i + 1, sortOrder: i },
    });
  }
  await logGen(
    projectId,
    "quality",
    "removed_offtopic_figures",
    bad
      .slice(0, 5)
      .map((f) => f.caption)
      .join(" | ")
  );
  return bad.length;
}

function paragraphsWithUnsupportedNumbers(text: string): number {
  const numericRe = /\b\d+(?:[,.]\d+)?\s*(?:%|процент|руб|тыс|млн|млрд|дн|дней|час|год|лет)\b/i;
  const citationRe = /\[[0-9;,\s]+\]|\([А-ЯЁA-Z][^)]+,\s*(?:19|20)\d{2}\)|по данным|согласно|рассчитан|расчет|составлено автором/i;
  return text
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter((p) => numericRe.test(p) && !citationRe.test(p)).length;
}

function addContentIssues(
  issues: QualityIssue[],
  project: { topic: string; domain: string | null },
  sections: SectionRow[],
  figures: FigureRow[]
) {
  const keywords = extractTopicKeywords(project.topic).filter((k) => k.length >= 4).slice(0, 12);
  const bodySections = sections.filter((s) => s.kind === "section");
  const topicCovered = keywords.length
    ? bodySections.filter((s) => sectionTopicHits(s, keywords) >= Math.min(2, keywords.length)).length
    : bodySections.length;

  if (bodySections.length >= 6 && topicCovered < Math.ceil(bodySections.length * 0.55)) {
    issues.push({
      code: "weak_topic_focus",
      severity: "warning",
      message: `Тема слабо прослеживается в разделах: ${topicCovered}/${bodySections.length} разделов содержат ключевые признаки темы.`,
    });
  }

  const markers = domainMarkers(project.domain);
  const chapter2Text = lowerText(sections.filter((s) => s.chapterNum === 2).map((s) => `${s.title}\n${s.content ?? ""}`).join("\n\n"));
  const chapter3Text = lowerText(sections.filter((s) => s.chapterNum === 3).map((s) => `${s.title}\n${s.content ?? ""}`).join("\n\n"));
  const chapter2Hits = markers.chapter2.filter((re) => re.test(chapter2Text)).length;
  const chapter3Hits = markers.chapter3.filter((re) => re.test(chapter3Text)).length;

  if (chapter2Text && chapter2Hits < 3) {
    issues.push({
      code: "weak_practical_chapter",
      severity: "error",
      message: `Глава 2 выглядит недостаточно практической: найдено ${chapter2Hits} содержательных признаков анализа.`,
    });
  }
  if (chapter3Text && chapter3Hits < 3) {
    issues.push({
      code: "weak_project_chapter",
      severity: "error",
      message: `Глава 3 выглядит недостаточно проектной: найдено ${chapter3Hits} признаков решений/внедрения/оценки.`,
    });
  }

  const tableFigures = figures.filter((f) => f.kind === "table");
  const offTopicFigures = figures.filter((f) => figureOffTopicReason(project, f));
  if (offTopicFigures.length) {
    issues.push({
      code: "offtopic_figures",
      severity: "error",
      message: `В таблицах/рисунках обнаружены элементы другой предметной области: ${offTopicFigures
        .slice(0, 3)
        .map((f) => f.caption)
        .join("; ")}.`,
    });
  }

  const weakTables = tableFigures.map((f) => weakTableReason(f)).filter(Boolean);
  if (tableFigures.length >= 5 && weakTables.length > Math.max(4, Math.floor(tableFigures.length * 0.35))) {
    issues.push({
      code: "weak_tables",
      severity: "warning",
      message: `Много слабых таблиц: ${weakTables.length}/${tableFigures.length}. Нужно больше аналитических таблиц по объекту, требованиям, модулям, рискам и эффективности.`,
    });
  }

  const ch23TableCount = figures.filter((f) => f.kind === "table" && sections.some((s) => s.id === f.sectionId && (s.chapterNum === 2 || s.chapterNum === 3))).length;
  if (ch23TableCount < 4) {
    issues.push({
      code: "few_practical_tables",
      severity: "warning",
      message: `В практических главах мало таблиц: ${ch23TableCount}.`,
    });
  }

  const unsupportedNumeric = paragraphsWithUnsupportedNumbers(sections.map((s) => s.content ?? "").join("\n\n"));
  if (unsupportedNumeric > 8) {
    issues.push({
      code: "unsupported_numeric_claims",
      severity: "warning",
      message: `Найдено ${unsupportedNumeric} абзацев с числовыми утверждениями без явной ссылки, расчета или формулировки "по данным".`,
    });
  }
}

async function expandSection(projectId: string, section: SectionRow): Promise<boolean> {
  if (!section.content?.trim()) return false;
  const project = await prisma.generationProject.findUnique({ where: { id: projectId } });
  if (!project) return false;

  const sources = await getVerifiedSources(projectId);
  const currentWords = countWords(section.content);
  const minWords = sectionMinWords(section);
  const missingWords = Math.min(750, Math.max(220, minWords - currentWords + 220));
  const target = Math.max(minWords + 300, currentWords + missingWords);

  const raw = await chatCompletion(
    env.genModelWrite,
    [
      {
        role: "system",
        content: [
          "Ты научный редактор ВКР. Доработай раздел так, чтобы он выглядел написанным реальным студентом и научно корректным.",
          "Используй только факты из проверенных источников ниже. Не выдумывай цифры, компании, KPI, судебные дела, даты и авторов.",
          "Не добавляй markdown, JSON, списки массивов, служебные маркеры, SourceRef, FIGURES_JSON.",
          "Сохрани смысл текущего текста, но углуби аргументацию, добавь связные абзацы, уточни методику, объект, проблемы и выводы по разделу.",
          "Цитирование в тексте: автор и год в естественной форме. Не копируй подряд более 5 слов из источника.",
          "Верни только чистый текст раздела без заголовка.",
          "Для этой задачи верни только дополнительные абзацы, а не полную новую версию раздела.",
        ].join("\n"),
      },
      {
        role: "user",
        content: [
          `Тема ВКР: ${project.topic}`,
          `Раздел: ${section.title}`,
          `Текущий объем: ${currentWords} слов. Нужно не меньше ${target} слов.`,
          `Добавь примерно ${missingWords} новых слов. Верни только новый фрагмент без заголовка и без повторения текущего текста.`,
          "",
          "Текущий текст:",
          section.content,
          "",
          "Проверенные источники:",
          sourceBrief(sources),
        ].join("\n"),
      },
    ],
    {
      temperature: 0.45,
      maxTokens: 5000,
      projectId,
      purpose: "write",
    }
  );

  const addition = finalizeSectionText(raw, section.title);
  const additionWords = countWords(addition);
  if (additionWords < 80) return false;
  if (LEAK_RE.test(addition)) return false;

  const expanded = finalizeSectionText(`${section.content.trim()}\n\n${addition}`, section.title);
  const expandedWords = countWords(expanded);
  if (expandedWords <= currentWords + 60) return false;
  if (LEAK_RE.test(expanded)) return false;

  await prisma.generationSection.update({
    where: { id: section.id },
    data: { content: expanded },
  });
  await logGen(
    projectId,
    "quality",
    "expanded_section",
    `${section.title}: ${currentWords} -> ${expandedWords} words; min=${minWords}`
  );
  return true;
}

export async function ensureSectionDepth(projectId: string): Promise<number> {
  let changed = 0;
  for (let pass = 0; pass < 2; pass++) {
    const sections = await prisma.generationSection.findMany({
      where: { projectId, kind: { not: "bibliography" } },
      orderBy: { sortOrder: "asc" },
    });

    let passChanged = 0;
    for (const section of sections) {
      if (changed >= 12) break;
      const words = countWords(section.content ?? "");
      if (words >= sectionMinWords(section)) continue;
      if (await expandSection(projectId, section)) {
        changed++;
        passChanged++;
      }
    }
    if (changed >= 12) break;
    if (!passChanged) break;
  }
  return changed;
}

export async function ensureBodyVolume(projectId: string): Promise<number> {
  let changed = 0;
  const maxExpansions = 8;

  for (let i = 0; i < maxExpansions; i++) {
    const sections = await prisma.generationSection.findMany({
      where: { projectId, kind: { not: "bibliography" } },
      orderBy: { sortOrder: "asc" },
    });
    const bodyWords = countWords(sections.map((s) => s.content ?? "").join("\n\n"));
    if (bodyWords >= COMPLIANCE.targetWordsMin) break;

    const candidates = sections
      .filter((s) => s.content?.trim() && s.kind === "section")
      .map((s) => ({ section: s, words: countWords(s.content ?? "") }))
      .filter((x) => x.words < 1250)
      .sort((a, b) => a.words - b.words);

    const picked = candidates[0]?.section;
    if (!picked) break;

    if (await expandSection(projectId, picked)) {
      changed++;
    } else {
      break;
    }
  }

  return changed;
}

export async function buildQualityReport(projectId: string): Promise<QualityReport> {
  const project = await prisma.generationProject.findUnique({ where: { id: projectId } });
  if (!project) throw new Error("Project not found");

  const [sections, figures, sources] = await Promise.all([
    prisma.generationSection.findMany({ where: { projectId }, orderBy: { sortOrder: "asc" } }),
    prisma.generationFigure.findMany({ where: { projectId } }),
    getVerifiedSources(projectId),
  ]);

  const issues: QualityIssue[] = [];
  const bodySections = sections.filter((s) => s.kind !== "bibliography");
  const bodyText = bodySections.map((s) => s.content ?? "").join("\n\n");
  const allText = sections.map((s) => s.content ?? "").join("\n\n");
  const bodyWords = countWords(bodyText);
  const words = countWords(allText);
  const tableCount = figures.filter((f) => f.kind === "table").length;

  const relevantSources = sources.filter(
    (s) => {
      const metadata = (s.metadata ?? {}) as Record<string, unknown>;
      const trustedLegalSeed =
        (project.domain === "law" || project.domain === "legaltech") &&
        s.provider === "subject-seed" &&
        metadata.verifyMethod === "trusted-subject-seed";
      const trustedItSupportSeed =
        project.domain === "it" &&
        s.provider === "subject-seed" &&
        metadata.verifyMethod === "trusted-subject-seed";
      return trustedLegalSeed || trustedItSupportSeed || topicRelevanceScore(project.topic, project.domain ?? "general", s.title, s.parsedExcerpt ?? "") >= 4;
    }
  );

  if (bodyWords < COMPLIANCE.targetWordsMin) {
    issues.push({
      code: "body_too_short",
      severity: "warning",
      message: `Недостаточный объем основного текста: ${bodyWords} слов при минимуме ${COMPLIANCE.targetWordsMin}.`,
    });
  }

  const requiredKinds = ["introduction", "conclusion", "bibliography"];
  for (const kind of requiredKinds) {
    if (!sections.some((s) => s.kind === kind && (s.content?.trim().length ?? 0) > 100)) {
      issues.push({ code: `missing_${kind}`, severity: "error", message: `Нет полноценного раздела ${kind}.` });
    }
  }

  const numberedSections = sections.filter((s) => s.kind === "section").length;
  if (numberedSections < 9) {
    issues.push({
      code: "too_few_sections",
      severity: "error",
      message: `Недостаточно параграфов: ${numberedSections} вместо ожидаемых 9.`,
    });
  }

  for (const section of bodySections) {
    const sectionWords = countWords(section.content ?? "");
    const minWords = sectionMinWords(section);
    if (sectionWords < minWords) {
      issues.push({
        code: "section_too_short",
        severity: "warning",
        message: `${section.title}: ${sectionWords} слов при минимуме ${minWords}.`,
      });
    }
  }

  const hardMinSources = Math.min(env.genMinSources, env.genHardMinSources);
  const targetSources = Math.min(env.genMinSources, COMPLIANCE.minSources);
  if (relevantSources.length < hardMinSources) {
    issues.push({
      code: "too_few_relevant_sources",
      severity: "error",
      message: `Недостаточно релевантных проверенных источников: ${relevantSources.length}.`,
    });
  }

  if (sources.length !== relevantSources.length) {
    issues.push({
      code: "offtopic_sources",
      severity: "error",
      message: `В списке источников есть нерелевантные позиции: ${sources.length - relevantSources.length}.`,
    });
  }

  if (figures.length < 5) {
    issues.push({
      code: "too_few_figures",
      severity: "warning",
      message: `Мало таблиц/рисунков для ВКР: ${figures.length}.`,
    });
  }

  if (LEAK_RE.test(allText)) {
    issues.push({
      code: "generation_leak",
      severity: "error",
      message: "В тексте обнаружены служебные маркеры генерации или JSON.",
    });
  }

  addContentIssues(
    issues,
    { topic: project.topic, domain: project.domain },
    bodySections,
    figures.map((f) => ({
      kind: f.kind,
      caption: f.caption,
      sectionId: f.sectionId,
      dataJson: f.dataJson,
    }))
  );

  return {
    ok: !issues.some((i) => i.severity === "error"),
    words,
    bodyWords,
    sources: sources.length,
    relevantSources: relevantSources.length,
    tables: tableCount,
    sections: numberedSections,
    issues,
  };
}

export async function enforceQualityBeforeExport(projectId: string): Promise<QualityReport> {
  await sanitizeAllSections(projectId);
  const removedFigures = await removeOffTopicFigures(projectId);
  const expanded = await ensureSectionDepth(projectId);
  const volumeExpanded = await ensureBodyVolume(projectId);
  if (expanded || volumeExpanded || removedFigures) {
    await sanitizeAllSections(projectId);
    await logGen(
      projectId,
      "quality",
      "expanded",
      `${expanded} short sections expanded; ${volumeExpanded} body-volume expansions; ${removedFigures} off-topic figures removed`
    );
  }

  const report = await buildQualityReport(projectId);
  await logGen(
    projectId,
    "quality",
    report.ok ? "success" : "error",
    `words=${report.bodyWords}; sources=${report.relevantSources}/${report.sources}; figures=${report.tables}; issues=${report.issues
      .map((i) => `${i.code}:${i.message}`)
      .join(" | ")}`
  );
  return report;
}
