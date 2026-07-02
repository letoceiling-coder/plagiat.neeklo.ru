/**
 * Эвристическая оценка оригинальности — калибровка по этalon ВКР (~86% как в Antiplagiat).
 * Библиография исключается. Совпадения с excerpt источников штрафуются сильнее.
 */

import { AP_BANNED_PHRASES } from "../generation/ap-banned-phrases";

const CLICHE_PHRASES = [
  "в современном мире",
  "играет важную роль",
  "в настоящее время",
  "важно отметить",
  "таким образом",
  "следует отметить",
  "необходимо отметить",
  "как известно",
  "представляет собой",
  "является одним из",
  "в условиях современного",
  "в заключение следует",
  "не вызывает сомнений",
  "актуальность темы исследования обусловлена",
  "степень разработанности",
  "практическая значимость работы",
  "практическая значимость результатов",
  "системный взгляд",
  "глубокий разбор",
  "в условиях цифровизации",
  "в условиях современной экономики",
  "формирование лояльности клиентов",
  "управление взаимоотношениями с клиентами",
  ...AP_BANNED_PHRASES.slice(0, 12),
];

const TEMPLATE_PHRASES = [
  "объектом исследования",
  "предметом исследования",
  "целью работы является",
  "для достижения цели",
  "методологическую основу",
  "информационную базу",
  "структура работы",
  "выводы по главе",
  "список использованных",
];

const AI_MARKERS = [
  "важно отметить",
  "таким образом",
  "следует подчеркнуть",
  "в заключение",
  "кроме того",
  "также стоит",
  "необходимо подчеркнуть",
];

export interface OriginalityInput {
  text: string;
  sourceTexts?: string[];
  /** Базовый «академический» шум как у готовых ВКР (~9%) */
  baselineMatches?: number;
}

export interface OriginalityBreakdown {
  originality: number;
  matches: number;
  citations: number;
  selfCitations: number;
  details: {
    sourceOverlap: number;
    cliche: number;
    template: number;
    selfDup: number;
    aiMarkers: number;
    baseline: number;
    citationBlock: number;
  };
}

function tokenize(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

function ngrams(words: string[], n: number): string[] {
  if (words.length < n) return [];
  const out: string[] = [];
  for (let i = 0; i <= words.length - n; i++) {
    out.push(words.slice(i, i + n).join(" "));
  }
  return out;
}

export function stripBibliography(text: string): string {
  const lines = text.split(/\n+/);
  const cut = lines.findIndex((l) =>
    /список\s+(использован|литератур)|библиограф/i.test(l)
  );
  if (cut === -1) return text;
  return lines.slice(0, cut).join("\n");
}

function countCitationWords(text: string): number {
  const lines = text.split(/(?<=[.!?…])\s+|\n+/);
  let n = 0;
  for (const line of lines) {
    const l = line.toLowerCase();
    if (
      /(?:федеральн|кодекс|гост\s|приказ|постановлен|санпин|\/\/\s)/.test(l) &&
      l.length > 30
    ) {
      n += tokenize(line).length;
    }
  }
  return n;
}

function shingleSet(words: string[], n: number): Set<string> {
  return new Set(ngrams(words, n));
}

function overlapRatio(body: Set<string>, corpus: Set<string>): number {
  if (!body.size || !corpus.size) return 0;
  let hit = 0;
  for (const g of body) {
    if (corpus.has(g)) hit++;
  }
  return hit / body.size;
}

function phraseHitRate(text: string, phrases: string[]): number {
  const lower = text.toLowerCase();
  let hits = 0;
  for (const p of phrases) {
    const re = new RegExp(p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    hits += (lower.match(re) ?? []).length;
  }
  const words = tokenize(text).length || 1;
  return Math.min(8, (hits / words) * 400);
}

function selfDupRate(words: string[]): number {
  const ng = ngrams(words, 8);
  if (!ng.length) return 0;
  const c = new Map<string, number>();
  for (const g of ng) c.set(g, (c.get(g) ?? 0) + 1);
  let excess = 0;
  for (const v of c.values()) if (v > 1) excess += v - 1;
  return Math.min(6, (excess / ng.length) * 100 * 2.5);
}

/** Оценка оригинальности в стиле Antiplagiat (без bib) */
export function analyzeOriginality(input: OriginalityInput): OriginalityBreakdown {
  const bodyText = stripBibliography(input.text);
  const words = tokenize(bodyText);
  const totalWords = words.length || 1;
  const body8 = shingleSet(words, 8);

  let sourceOverlap = 0;
  if (input.sourceTexts?.length) {
    const corpus = new Set<string>();
    for (const s of input.sourceTexts) {
      for (const g of ngrams(tokenize(s), 8)) corpus.add(g);
    }
    sourceOverlap = Math.min(45, overlapRatio(body8, corpus) * 100 * 1.4);
  }

  const cliche = phraseHitRate(bodyText, CLICHE_PHRASES);
  const template = Math.min(5, phraseHitRate(bodyText, TEMPLATE_PHRASES) * 0.35);
  const aiMarkers = phraseHitRate(bodyText, AI_MARKERS);
  const selfDup = selfDupRate(words);
  const baseline = input.baselineMatches ?? 9;

  const citationWords = countCitationWords(bodyText);
  const citationBlock = Math.min(14, (citationWords / totalWords) * 100 * 0.55);

  const matches = Math.min(
    55,
    Math.round(
      (baseline +
        sourceOverlap * 0.85 +
        cliche * 0.6 +
        template +
        selfDup +
        aiMarkers * 0.5) *
        100
    ) / 100
  );

  const citations = Math.round(citationBlock * 100) / 100;
  const selfCitations = 0;
  const originality = Math.max(
    0,
    Math.round((100 - matches - citations - selfCitations) * 100) / 100
  );

  return {
    originality,
    matches,
    citations,
    selfCitations,
    details: {
      sourceOverlap: Math.round(sourceOverlap * 100) / 100,
      cliche: Math.round(cliche * 100) / 100,
      template: Math.round(template * 100) / 100,
      selfDup: Math.round(selfDup * 100) / 100,
      aiMarkers: Math.round(aiMarkers * 100) / 100,
      baseline,
      citationBlock: Math.round(citationBlock * 100) / 100,
    },
  };
}

/** Оценка для пайплайна генерации: меньше штраф за overlap с verified-источниками */
export function analyzeOriginalityForGeneration(input: OriginalityInput): OriginalityBreakdown {
  const withSources = analyzeOriginality(input);
  if (!input.sourceTexts?.length) return withSources;

  const reducedOverlap = withSources.details.sourceOverlap * 0.25;
  const matches = Math.min(
    55,
    Math.round(
      (withSources.details.baseline +
        reducedOverlap +
        withSources.details.cliche * 0.6 +
        withSources.details.template +
        withSources.details.selfDup +
        withSources.details.aiMarkers * 0.5) *
        100
    ) / 100
  );
  const citations = withSources.citations;
  const originality = Math.max(
    0,
    Math.round((100 - matches - citations - withSources.selfCitations) * 100) / 100
  );

  return {
    ...withSources,
    originality,
    matches,
    details: { ...withSources.details, sourceOverlap: reducedOverlap },
  };
}

/** Секции с высоким пересечением с источниками — кандидаты на рерайт */
export function sectionsNeedingRewrite(
  sections: Array<{ id: string; content: string }>,
  sourceTexts: string[],
  threshold = 12
): string[] {
  const corpus = new Set<string>();
  for (const s of sourceTexts) {
    for (const g of ngrams(tokenize(s), 8)) corpus.add(g);
  }
  const ids: string[] = [];
  for (const sec of sections) {
    if (!sec.content || sec.content.length < 80) continue;
    const body8 = shingleSet(tokenize(sec.content), 8);
    const ov = overlapRatio(body8, corpus) * 100;
    if (ov >= threshold) ids.push(sec.id);
  }
  return ids;
}
