/**
 * Эвристическое определение сгенерированного ИИ-текста (без внешних API).
 *
 * Аналог модуля «Подозрительный документ / ИИ» в Antiplagiat: возвращает долю
 * текста (%) с признаками машинной генерации и разбивку по сигналам.
 *
 * Сигналы (каждый нормируется в 0..1, затем взвешенно агрегируется):
 *  - burstiness  — низкая вариативность длины предложений (LLM пишет «ровно»);
 *  - perplexity  — насыщенность шаблонными клише и канцеляритом;
 *  - transitions — избыток связок «таким образом / кроме того / следовательно»;
 *  - uniformity  — однотипные зачины предложений и абзацев;
 *  - diversity   — заниженное лексическое разнообразие (TTR) на больших текстах;
 *  - punctuation — бедная пунктуация (нет тире, скобок, вопросов, многоточий);
 *  - repetition  — самоповтор 4-грамм.
 */

const AI_CLICHES = [
  "важно отметить",
  "следует отметить",
  "необходимо отметить",
  "стоит отметить",
  "следует подчеркнуть",
  "необходимо подчеркнуть",
  "таким образом",
  "в заключение",
  "в современном мире",
  "в настоящее время",
  "играет важную роль",
  "играет ключевую роль",
  "играет решающую роль",
  "является одним из",
  "представляет собой",
  "не вызывает сомнений",
  "комплексный подход",
  "ключевым аспектом",
  "важным аспектом является",
  "особое значение имеет",
  "позволяет повысить",
  "способствует повышению",
  "способствует росту",
  "можно сделать вывод",
  "в условиях современной",
  "в условиях цифровизации",
  "системный подход",
  "системный взгляд",
  "глубокий разбор",
  "практическая значимость результатов",
  "широкий спектр",
  "неотъемлемой частью",
  "залогом успеха",
];

const TRANSITIONS = [
  "таким образом",
  "кроме того",
  "более того",
  "следовательно",
  "вместе с тем",
  "в свою очередь",
  "тем не менее",
  "в частности",
  "помимо этого",
  "наряду с этим",
  "как следствие",
  "в результате этого",
  "исходя из этого",
];

function sentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function words(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function countPhrases(lower: string, phrases: string[]): number {
  let hits = 0;
  for (const p of phrases) {
    const re = new RegExp(p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    hits += (lower.match(re) ?? []).length;
  }
  return hits;
}

/** Коэффициент вариации длины предложений: чем ниже, тем «ровнее» (AI-подобно). */
function burstinessSignal(sents: string[]): { value: number; score: number } {
  const lens = sents.map((s) => words(s).length).filter((n) => n > 0);
  if (lens.length < 6) return { value: 1, score: 0 };
  const mean = lens.reduce((a, b) => a + b, 0) / lens.length;
  if (mean === 0) return { value: 1, score: 0 };
  const variance = lens.reduce((a, b) => a + (b - mean) ** 2, 0) / lens.length;
  const cv = Math.sqrt(variance) / mean; // коэффициент вариации
  // Человеческий научный текст обычно CV ~0.5–0.8; LLM ~0.25–0.45.
  const score = clamp01((0.55 - cv) / 0.4);
  return { value: Math.round(cv * 100) / 100, score };
}

function clicheSignal(lower: string, totalWords: number): { value: number; score: number } {
  const hits = countPhrases(lower, AI_CLICHES);
  const per1000 = totalWords ? (hits / totalWords) * 1000 : 0;
  // >6 клише на 1000 слов — сильный признак.
  const score = clamp01(per1000 / 6);
  return { value: Math.round(per1000 * 10) / 10, score };
}

function transitionSignal(lower: string, sentCount: number): { value: number; score: number } {
  const hits = countPhrases(lower, TRANSITIONS);
  const perSentence = sentCount ? hits / sentCount : 0;
  // LLM начинает/связывает >18% предложений переходами.
  const score = clamp01(perSentence / 0.18);
  return { value: Math.round(perSentence * 1000) / 10, score };
}

/** Доля повторяющихся зачинов предложений (первые 2 слова). */
function uniformitySignal(sents: string[]): { value: number; score: number } {
  if (sents.length < 8) return { value: 0, score: 0 };
  const starts = new Map<string, number>();
  for (const s of sents) {
    const w = words(s).slice(0, 2).join(" ");
    if (w) starts.set(w, (starts.get(w) ?? 0) + 1);
  }
  let repeated = 0;
  for (const v of starts.values()) if (v > 1) repeated += v - 1;
  const ratio = repeated / sents.length;
  const score = clamp01(ratio / 0.25);
  return { value: Math.round(ratio * 1000) / 10, score };
}

/** Лексическое разнообразие (Type-Token Ratio) на скользящем окне. */
function diversitySignal(allWords: string[]): { value: number; score: number } {
  if (allWords.length < 200) return { value: 1, score: 0 };
  const window = 400;
  const ratios: number[] = [];
  for (let i = 0; i + window <= allWords.length; i += window) {
    const slice = allWords.slice(i, i + window);
    ratios.push(new Set(slice).size / window);
  }
  if (!ratios.length) {
    const ttr = new Set(allWords).size / allWords.length;
    ratios.push(ttr);
  }
  const ttr = ratios.reduce((a, b) => a + b, 0) / ratios.length;
  // Человеческий научный текст TTR(400) ~0.55–0.7; LLM ниже (повторяет лексику).
  const score = clamp01((0.58 - ttr) / 0.22);
  return { value: Math.round(ttr * 100) / 100, score };
}

/** Бедность пунктуации: мало тире / скобок / вопросов / многоточий. */
function punctuationSignal(text: string, sentCount: number): { value: number; score: number } {
  if (sentCount < 8) return { value: 0, score: 0 };
  const varied = (text.match(/[—–]|\(|\)|[«»"]|\?|…|;|:/g) ?? []).length;
  const perSentence = varied / sentCount;
  // Живой текст: >0.6 «вариативных» знаков на предложение; LLM-абзацы суше.
  const score = clamp01((0.6 - perSentence) / 0.6);
  return { value: Math.round(perSentence * 100) / 100, score };
}

/** Самоповтор 4-грамм (LLM склонен к «шаблонной» фразеологии). */
function repetitionSignal(allWords: string[]): { value: number; score: number } {
  if (allWords.length < 80) return { value: 0, score: 0 };
  const grams = new Map<string, number>();
  for (let i = 0; i + 4 <= allWords.length; i++) {
    const g = allWords.slice(i, i + 4).join(" ");
    grams.set(g, (grams.get(g) ?? 0) + 1);
  }
  let excess = 0;
  let total = 0;
  for (const v of grams.values()) {
    total += v;
    if (v > 1) excess += v - 1;
  }
  const ratio = total ? excess / total : 0;
  const score = clamp01(ratio / 0.08);
  return { value: Math.round(ratio * 1000) / 10, score };
}

export interface AiSignal {
  key: string;
  label: string;
  value: number;
  unit: string;
  score: number; // 0..1 вклад в итог
  detail: string;
}

export interface AiSuspiciousSentence {
  text: string;
  reason: string;
  score: number; // 0..100
}

export interface AiDetectionResult {
  aiScore: number; // 0..100 — доля текста с признаками генерации ИИ
  verdict: "low" | "medium" | "high";
  confidence: number; // 0..100 — уверенность оценки
  signals: AiSignal[];
  suspiciousSentences: AiSuspiciousSentence[];
}

const WEIGHTS: Record<string, number> = {
  burstiness: 0.24,
  perplexity: 0.22,
  transitions: 0.16,
  uniformity: 0.13,
  diversity: 0.12,
  punctuation: 0.08,
  repetition: 0.05,
};

function suspiciousSentences(sents: string[]): AiSuspiciousSentence[] {
  const out: AiSuspiciousSentence[] = [];
  for (const s of sents) {
    const lower = s.toLowerCase();
    const cliche = countPhrases(lower, AI_CLICHES);
    const trans = countPhrases(lower, TRANSITIONS);
    const wlen = words(s).length;
    if (wlen < 6) continue;
    let score = 0;
    const reasons: string[] = [];
    if (cliche >= 1) {
      score += 45 * cliche;
      reasons.push("шаблонные клише");
    }
    if (trans >= 1) {
      score += 25 * trans;
      reasons.push("связка-переход в начале/середине");
    }
    if (wlen >= 32 && /,/.test(s) && !/[—–()«»"?;:]/.test(s)) {
      score += 25;
      reasons.push("длинное «ровное» предложение без живой пунктуации");
    }
    if (score >= 45) {
      out.push({
        text: s.length > 320 ? s.slice(0, 317) + "…" : s,
        reason: reasons.join(", "),
        score: Math.min(100, Math.round(score)),
      });
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 20);
}

/** Главная функция: оценка доли ИИ-сгенерированного текста. */
export function detectAiContent(text: string): AiDetectionResult {
  const clean = (text ?? "").trim();
  const sents = sentences(clean);
  const allWords = words(clean);
  const lower = clean.toLowerCase();

  if (allWords.length < 60) {
    return {
      aiScore: 0,
      verdict: "low",
      confidence: 20,
      signals: [],
      suspiciousSentences: [],
    };
  }

  const burst = burstinessSignal(sents);
  const cliche = clicheSignal(lower, allWords.length);
  const trans = transitionSignal(lower, sents.length);
  const uni = uniformitySignal(sents);
  const div = diversitySignal(allWords);
  const punct = punctuationSignal(clean, sents.length);
  const rep = repetitionSignal(allWords);

  const signals: AiSignal[] = [
    {
      key: "burstiness",
      label: "Вариативность длины предложений",
      value: burst.value,
      unit: "CV",
      score: burst.score,
      detail: "Машинный текст пишет «ровно»; низкий коэффициент вариации длины — признак ИИ.",
    },
    {
      key: "perplexity",
      label: "Насыщенность шаблонными клише",
      value: cliche.value,
      unit: "на 1000 слов",
      score: cliche.score,
      detail: "Канцелярит и штампы («важно отметить», «таким образом») типичны для LLM.",
    },
    {
      key: "transitions",
      label: "Избыток связок-переходов",
      value: trans.value,
      unit: "% предложений",
      score: trans.score,
      detail: "ИИ перегружает текст связками «кроме того», «следовательно», «более того».",
    },
    {
      key: "uniformity",
      label: "Однотипность зачинов",
      value: uni.value,
      unit: "% повторов",
      score: uni.score,
      detail: "Повторяющиеся начала предложений указывают на генеративный паттерн.",
    },
    {
      key: "diversity",
      label: "Лексическое разнообразие (TTR)",
      value: div.value,
      unit: "TTR-400",
      score: div.score,
      detail: "Пониженное разнообразие словаря на длинных фрагментах характерно для ИИ.",
    },
    {
      key: "punctuation",
      label: "Живость пунктуации",
      value: punct.value,
      unit: "знаков/предл.",
      score: punct.score,
      detail: "Бедная пунктуация (нет тире, скобок, вопросов) — косвенный признак генерации.",
    },
    {
      key: "repetition",
      label: "Самоповтор фразеологии",
      value: rep.value,
      unit: "% 4-грамм",
      score: rep.score,
      detail: "Повтор устойчивых 4-словных оборотов выше нормы.",
    },
  ];

  let weighted = 0;
  for (const s of signals) weighted += s.score * (WEIGHTS[s.key] ?? 0);

  // Лёгкая нелинейность: подчёркиваем явные случаи, гасим шум на «чистых» текстах.
  const aiScoreRaw = Math.pow(weighted, 0.85) * 100;
  const aiScore = Math.round(Math.min(99, Math.max(0, aiScoreRaw)) * 10) / 10;

  const verdict: AiDetectionResult["verdict"] =
    aiScore >= 55 ? "high" : aiScore >= 25 ? "medium" : "low";

  // Уверенность растёт с объёмом текста.
  const confidence = Math.round(
    Math.min(95, 45 + Math.min(40, allWords.length / 120))
  );

  return {
    aiScore,
    verdict,
    confidence,
    signals,
    suspiciousSentences: suspiciousSentences(sents),
  };
}
