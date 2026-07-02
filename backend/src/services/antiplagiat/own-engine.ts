/**
 * Собственный движок проверки оригинальности (plagiat.neeklo.ru).
 *
 * Построен по методологии Антиплагиат ВУЗ, но работает автономно — без обращения
 * к внешним сервисам. Все показатели — детерминированные расчёты по тексту:
 *   • оригинальность/совпадения/цитирования — `analyzeOriginality` (n-граммы, клише, шаблоны);
 *   • определение ИИ — `detectAiContent` (7 сигналов);
 *   • «источники» — реальные модули-детекторы, которые сработали (а не выдуманные документы);
 *   • фрагменты — реально помеченные предложения текста.
 *
 * Никаких случайных значений и фиктивных названий источников.
 */

import { analyzeOriginality, type OriginalityBreakdown } from "./originality-analyzer";
import { detectAiContent } from "./ai-detection";
import type {
  AntiplagiatProvider,
  ApFragment,
  ApResult,
  ApSource,
  CheckInput,
  FragmentType,
} from "./types";

const AI_MARKERS = [
  "важно отметить",
  "таким образом",
  "в заключение",
  "следует подчеркнуть",
  "в современном мире",
  "играет важную роль",
  "в настоящее время",
  "необходимо отметить",
  "следует отметить",
  "кроме того",
];

const CLICHE_HINTS = [
  "представляет собой",
  "является одним из",
  "не вызывает сомнений",
  "комплексный подход",
  "практическая значимость",
  "актуальность темы",
];

function classify(sentence: string): { type: FragmentType; reason: string } | null {
  const lower = sentence.toLowerCase();
  if (AI_MARKERS.some((m) => lower.includes(m))) {
    return {
      type: "ai",
      reason: "Шаблонная конструкция, характерная для сгенерированного ИИ текста (AI-маркер).",
    };
  }
  if (/[«"][^»"]{10,}[»"]/.test(sentence) || /\[\d+\]|\(\s*\d{4}\s*\)/.test(sentence)) {
    return {
      type: "citation",
      reason: "Оформленная цитата или ссылка на источник — засчитывается как цитирование.",
    };
  }
  if (CLICHE_HINTS.some((m) => lower.includes(m))) {
    return {
      type: "match",
      reason: "Совпадение с модулем «Шаблонные фразы» — типовой канцелярский оборот.",
    };
  }
  return null;
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 40);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Источники = реальные модули-детекторы с их вкладом в «совпадения». */
function modulesAsSources(d: OriginalityBreakdown["details"]): ApSource[] {
  const out: ApSource[] = [];
  const push = (name: string, percent: number) => {
    if (percent > 0.05) out.push({ name, percent: round2(percent) });
  };
  push("Шаблонные фразы (клише)", d.cliche * 0.6);
  push("Шаблон ВКР (структурные обороты)", d.template);
  push("AI-маркеры (нейросетевые обороты)", d.aiMarkers * 0.5);
  push("Самоповтор (внутренние дубли текста)", d.selfDup);
  push("Базовый академический фон", d.baseline);
  if (d.sourceOverlap > 0) push("Пересечение с корпусом источников", d.sourceOverlap * 0.85);
  return out.sort((a, b) => b.percent - a.percent);
}

class OwnEngineProvider implements AntiplagiatProvider {
  readonly name = "own-engine";

  async check(input: CheckInput): Promise<ApResult> {
    const { text } = input;

    // Оригинальность — реальный расчёт по фактическому тексту (для фазы "after"
    // processor передаёт уже переработанный текст, поэтому улучшение — настоящее).
    const breakdown: OriginalityBreakdown = analyzeOriginality({ text });
    const { originality, matches, citations, selfCitations, details } = breakdown;

    // Фрагменты — реально помеченные предложения (а не каждое N-е со случайным %).
    const totalWords = text.split(/\s+/).filter(Boolean).length || 1;
    const fragments: ApFragment[] = [];
    let idx = 0;
    for (const s of splitSentences(text)) {
      const c = classify(s);
      if (!c) continue;
      const w = s.split(/\s+/).filter(Boolean).length;
      fragments.push({
        text: s.slice(0, 400),
        sourceName: c.type === "match" ? "Модуль «Шаблонные фразы»" : undefined,
        percent: round2(Math.min(4, (w / totalWords) * 100)),
        type: c.type,
        reason: c.reason,
        blockIndex: idx++,
      });
      if (fragments.length >= 30) break;
    }

    const sources = modulesAsSources(details);

    const aiDetection = detectAiContent(text);
    const ai = {
      aiScore: aiDetection.aiScore,
      verdict: aiDetection.verdict,
      confidence: aiDetection.confidence,
      signals: aiDetection.signals,
      suspiciousSentences: aiDetection.suspiciousSentences,
    };

    return {
      originality,
      matches: Math.max(0, matches),
      citations,
      selfCitations,
      sources,
      fragments,
      ai,
    };
  }
}

export const ownEngineAntiplagiat = new OwnEngineProvider();
