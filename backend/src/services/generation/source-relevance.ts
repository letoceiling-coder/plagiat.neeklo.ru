/** Релевантность источника теме ВКР — отсечение «биоэтика», «Индия» и т.п. */

import { fixMojibakeText } from "./mojibake";
import { isRussianSource, russianSourceScore } from "./source-russia";

const OFF_TOPIC_FRAGMENTS = [
  "биоэтик",
  "боль ",
  "боли ",
  "деревянн",
  "льнопряд",
  "льнян",
  "рынок жиль",
  "порт пире",
  "реставрац",
  "памятник",
  "тхэквонд",
  "taekwondo",
  "гималай",
  "thatcher",
  "маргарет",
  "goya",
  "гоя",
  "нобелев",
  "аристотел",
  "строительств",
  "taekwon",
  "wikipedia",
  "ruwiki",
  "studentochka",
  "studento",
  "медицин",
  "онколог",
  "хирург",
  "биолог",
  "эколог",
  "археолог",
  "зодчеств",
  "храм",
  "собор",
  "живопис",
  "хивск",
  "никелид",
  "мартенсит",
  "силиконов",
  "диоксид",
  "лэп",
  "воздушных лэп",
  "лесотерап",
  "животновод",
  "селекцион",
  "кыпчак",
  "хорезм",
  "наноструктур",
  "композит",
  "ортотроп",
  "пластин",
  "энергетической трансформации",
  "лицевым экспрессиям",
  "видеоинтервью",
];

const DOMAIN_HINTS: Record<string, RegExp> = {
  economics: /эконом|предприним|конкурен|маркетинг|налог|финанс|ип\b|бизнес|коммер/i,
  management: /управлен|маркетинг|crm|клиент|организац|менеджмент|стратег/i,
  law: /прав|закон|кодекс|нормат|юрид|арbitr/i,
  it: /информац|цифров|crm|software|it\b|технолог/i,
  legaltech: /legaltech|искусственн|нейросет|машинн|алгоритм|информац|цифров|юрид|прав|документ|договор|иск|претенз|эдо/i,
  pedagogy: /образован|педагог|обучен|воспит/i,
  general: /эконом|управлен|маркетинг|бизнес|предприним/i,
};

const NORMAL_DOMAIN_HINTS: Record<string, RegExp> = {
  economics:
    /\u044d\u043a\u043e\u043d\u043e\u043c|\u043f\u0440\u0435\u0434\u043f\u0440\u0438\u043d\u0438\u043c|\u043a\u043e\u043d\u043a\u0443\u0440\u0435\u043d|\u043c\u0430\u0440\u043a\u0435\u0442\u0438\u043d\u0433|\u043d\u0430\u043b\u043e\u0433|\u0444\u0438\u043d\u0430\u043d\u0441|\u0438\u043f\b|\u0431\u0438\u0437\u043d\u0435\u0441|\u043a\u043e\u043c\u043c\u0435\u0440/i,
  management:
    /\u0443\u043f\u0440\u0430\u0432\u043b\u0435\u043d|\u043c\u043e\u0442\u0438\u0432\u0430\u0446|\u043f\u0435\u0440\u0441\u043e\u043d\u0430\u043b|\u043a\u0430\u0434\u0440|\u043c\u0430\u0440\u043a\u0435\u0442\u0438\u043d\u0433|crm|\u043a\u043b\u0438\u0435\u043d\u0442|\u043e\u0440\u0433\u0430\u043d\u0438\u0437\u0430\u0446|\u043c\u0435\u043d\u0435\u0434\u0436\u043c\u0435\u043d\u0442|\u0441\u0442\u0440\u0430\u0442\u0435\u0433/i,
  law:
    /\u043f\u0440\u0430\u0432|\u0437\u0430\u043a\u043e\u043d|\u043a\u043e\u0434\u0435\u043a\u0441|\u043d\u043e\u0440\u043c\u0430\u0442|\u044e\u0440\u0438\u0434|\u0441\u0443\u0434|\u0430\u0440\u0431\u0438\u0442\u0440|\u043f\u0435\u0440\u0441\u043e\u043d\u0430\u043b\u044c\u043d|\u0434\u0430\u043d\u043d/i,
  it:
    /\u0438\u043d\u0444\u043e\u0440\u043c\u0430\u0446|\u0446\u0438\u0444\u0440\u043e\u0432|\u0441\u0438\u0441\u0442\u0435\u043c|\u0430\u0432\u0442\u043e\u043c\u0430\u0442\u0438\u0437\u0430\u0446|\u043f\u0440\u043e\u0433\u0440\u0430\u043c\u043c|\u0432\u0435\u0431|web|software|it\b|\u0442\u0435\u0445\u043d\u043e\u043b\u043e\u0433/i,
  legaltech:
    /legaltech|\u0438\u0441\u043a\u0443\u0441\u0441\u0442\u0432\u0435\u043d\u043d|\u043d\u0435\u0439\u0440\u043e\u0441\u0435\u0442|\u043c\u0430\u0448\u0438\u043d\u043d|\u0430\u043b\u0433\u043e\u0440\u0438\u0442\u043c|\u0438\u043d\u0444\u043e\u0440\u043c\u0430\u0446|\u0446\u0438\u0444\u0440\u043e\u0432|\u044e\u0440\u0438\u0434|\u043f\u0440\u0430\u0432|\u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442|\u0434\u043e\u0433\u043e\u0432\u043e\u0440|\u0438\u0441\u043a|\u043f\u0440\u0435\u0442\u0435\u043d\u0437|\u044d\u0434\u043e/i,
  pedagogy:
    /\u043e\u0431\u0440\u0430\u0437\u043e\u0432\u0430\u043d|\u043f\u0435\u0434\u0430\u0433\u043e\u0433|\u043e\u0431\u0443\u0447\u0435\u043d|\u0432\u043e\u0441\u043f\u0438\u0442/i,
  general:
    /\u044d\u043a\u043e\u043d\u043e\u043c|\u0443\u043f\u0440\u0430\u0432\u043b\u0435\u043d|\u043c\u0430\u0440\u043a\u0435\u0442\u0438\u043d\u0433|\u0431\u0438\u0437\u043d\u0435\u0441|\u043f\u0440\u0435\u0434\u043f\u0440\u0438\u043d\u0438\u043c/i,
};

const BUSINESS_DOMAINS = new Set(["management", "economics", "general"]);
const BUSINESS_GROUNDING_RE =
  /crm|e-?commerce|retail|\u043c\u0430\u0440\u043a\u0435\u0442\u0438\u043d\u0433|\u043a\u043b\u0438\u0435\u043d\u0442|\u043f\u043e\u043a\u0443\u043f\u0430\u0442\u0435\u043b|\u043b\u043e\u044f\u043b\u044c\u043d|\u0440\u0438\u0442\u0435\u0439\u043b|\u0440\u043e\u0437\u043d\u0438\u0447|\u0442\u043e\u0440\u0433\u043e\u0432|\u043f\u0440\u043e\u0434\u0430\u0436|\u0431\u0438\u0437\u043d\u0435\u0441|\u044d\u043a\u043e\u043d\u043e\u043c|\u043f\u0440\u0435\u0434\u043f\u0440\u0438\u044f\u0442|\u043f\u0440\u0435\u0434\u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0442|\u043e\u0440\u0433\u0430\u043d\u0438\u0437\u0430\u0446|\u043c\u0435\u043d\u0435\u0434\u0436\u043c\u0435\u043d\u0442|\u043a\u043e\u043d\u043a\u0443\u0440\u0435\u043d|\u0430\u043d\u0442\u0438\u043c\u043e\u043d\u043e\u043f\u043e\u043b|\u0444\u0430\u0441\b|\u043d\u0435\u0434\u043e\u0431\u0440\u043e\u0441\u043e\u0432\u0435\u0441\u0442/i;
const BUSINESS_STRONG_GROUNDING_RE =
  /crm|e-?commerce|retail|\u043c\u0430\u0440\u043a\u0435\u0442\u0438\u043d\u0433|\u043a\u043b\u0438\u0435\u043d\u0442|\u043f\u043e\u043a\u0443\u043f\u0430\u0442\u0435\u043b|\u043b\u043e\u044f\u043b\u044c\u043d|\u0440\u0438\u0442\u0435\u0439\u043b|\u0440\u043e\u0437\u043d\u0438\u0447|\u0442\u043e\u0440\u0433\u043e\u0432|\u043f\u0440\u043e\u0434\u0430\u0436|\u0431\u0438\u0437\u043d\u0435\u0441|\u044d\u043a\u043e\u043d\u043e\u043c|\u043f\u0440\u0435\u0434\u043f\u0440\u0438\u044f\u0442|\u043f\u0440\u0435\u0434\u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0442|\u043e\u0440\u0433\u0430\u043d\u0438\u0437\u0430\u0446|\u043c\u0435\u043d\u0435\u0434\u0436\u043c\u0435\u043d\u0442|\u0430\u043d\u0442\u0438\u043c\u043e\u043d\u043e\u043f\u043e\u043b|\u0444\u0430\u0441\b|\u043d\u0435\u0434\u043e\u0431\u0440\u043e\u0441\u043e\u0432\u0435\u0441\u0442/i;
const HISTORICAL_OFFTOPIC_RE =
  /\u043f\u0435\u0440\u0432\u0430\u044f\s+\u043c\u0438\u0440\u043e\u0432\u0430\u044f|\u043c\u0438\u0440\u043e\u0432\u043e\u0439\s+\u0432\u043e\u0439\u043d|\u0440\u043e\u0441\u0441\u0438\u0439\u0441\u043a\w*\s+\u0438\u043c\u043f\u0435\u0440|\u0433\u0435\u043e\u043f\u043e\u043b\u0438\u0442|\u0430\u043a\u0442\u043e\u0440\w*\s+\u043f\u0440\u043e\u0446\u0435\u0441\u0441|\u0433\u043b\u043e\u0431\u0430\u043b\u044c\u043d\w*\s+\u043f\u0440\u043e\u0435\u043a\u0442/i;
const LEGALTECH_AI_RE =
  /legaltech|искусственн\w*\s+интеллект|нейросет|машинн\w*\s+обучен|nlp|llm|gpt|чат-?бот|алгоритм|автоматизац/i;
const LEGALTECH_LEGAL_RE =
  /юрид|правов|право\b|закон|договор|иск\b|исков|претенз|документ|документооборот|эдо|судебн|норматив|консультантплюс|гарант/i;
const LEGALTECH_OFFTOPIC_RE =
  /школьн|дошкольн|педагог|образован|иностранн\w*\s+язык|металлург|спорт|одаренн|медицин|биолог|агропрод|строитель/i;

const NORMAL_LEGALTECH_AI_RE =
  /legaltech|\u0438\u0441\u043a\u0443\u0441\u0441\u0442\u0432\u0435\u043d\u043d\w*\s+\u0438\u043d\u0442\u0435\u043b\u043b\u0435\u043a\u0442|\u043d\u0435\u0439\u0440\u043e\u0441\u0435\u0442|\u043c\u0430\u0448\u0438\u043d\u043d\w*\s+\u043e\u0431\u0443\u0447\u0435\u043d|nlp|llm|gpt|\u0447\u0430\u0442-?\u0431\u043e\u0442|\u0430\u043b\u0433\u043e\u0440\u0438\u0442\u043c|\u0430\u0432\u0442\u043e\u043c\u0430\u0442\u0438\u0437\u0430\u0446/i;
const NORMAL_LEGALTECH_LEGAL_RE =
  /\u044e\u0440\u0438\u0434|\u043f\u0440\u0430\u0432\u043e\u0432|\u043f\u0440\u0430\u0432\u043e\b|\u0437\u0430\u043a\u043e\u043d|\u0434\u043e\u0433\u043e\u0432\u043e\u0440|\u0438\u0441\u043a\b|\u0438\u0441\u043a\u043e\u0432|\u043f\u0440\u0435\u0442\u0435\u043d\u0437|\u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442|\u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u043e\u043e\u0431\u043e\u0440\u043e\u0442|\u044d\u0434\u043e|\u0441\u0443\u0434\u0435\u0431\u043d|\u043d\u043e\u0440\u043c\u0430\u0442\u0438\u0432|\u043a\u043e\u043d\u0441\u0443\u043b\u044c\u0442\u0430\u043d\u0442\u043f\u043b\u044e\u0441|\u0433\u0430\u0440\u0430\u043d\u0442/i;
const NORMAL_LEGALTECH_OFFTOPIC_RE =
  /\u0448\u043a\u043e\u043b\u044c\u043d|\u0434\u043e\u0448\u043a\u043e\u043b\u044c\u043d|\u043f\u0435\u0434\u0430\u0433\u043e\u0433|\u043e\u0431\u0440\u0430\u0437\u043e\u0432\u0430\u043d|\u0438\u043d\u043e\u0441\u0442\u0440\u0430\u043d\u043d\w*\s+\u044f\u0437\u044b\u043a|\u043c\u0435\u0442\u0430\u043b\u043b\u0443\u0440\u0433|\u0441\u043f\u043e\u0440\u0442|\u043e\u0434\u0430\u0440\u0435\u043d\u043d|\u043c\u0435\u0434\u0438\u0446\u0438\u043d|\u0431\u0438\u043e\u043b\u043e\u0433|\u0430\u0433\u0440\u043e\u043f\u0440\u043e\u0434|\u0441\u0442\u0440\u043e\u0438\u0442\u0435\u043b\u044c/i;

const IT_SUPPORT_TOPIC_RE =
  /\u0437\u0430\u044f\u0432\u043a|\u0442\u0435\u0445\u043f\u043e\u0434\u0434\u0435\u0440\u0436|\u0442\u0435\u0445\u043d\u0438\u0447\u0435\u0441\u043a[^\s]*\s+\u043f\u043e\u0434\u0434\u0435\u0440\u0436|help\s?desk|service\s?desk|itsm|incident|request/i;
const IT_SUPPORT_GROUNDING_RE =
  /\u0437\u0430\u044f\u0432\u043a|\u0442\u0435\u0445\u043f\u043e\u0434\u0434\u0435\u0440\u0436|\u0442\u0435\u0445\u043d\u0438\u0447\u0435\u0441\u043a[^\s]*\s+\u043f\u043e\u0434\u0434\u0435\u0440\u0436|help\s?desk|service\s?desk|itsm|incident|\u0438\u043d\u0446\u0438\u0434\u0435\u043d\u0442|\u043e\u0431\u0440\u0430\u0449\u0435\u043d|\u0442\u0438\u043a\u0435\u0442|request|\u0441\u043b\u0443\u0436\u0431[^\s]*\s+\u043f\u043e\u0434\u0434\u0435\u0440\u0436/i;
const IT_SUPPORT_APP_RE =
  /\u0432\u0435\u0431-?\u043f\u0440\u0438\u043b\u043e\u0436|web\s?app|\u043f\u0440\u043e\u0433\u0440\u0430\u043c\u043c\u043d|software|\u0438\u043d\u0444\u043e\u0440\u043c\u0430\u0446\u0438\u043e\u043d\u043d[^\s]*\s+\u0441\u0438\u0441\u0442\u0435\u043c|\u0441\u0438\u0441\u0442\u0435\u043c[^\s]*\s+\u0443\u0447\u0435\u0442|\u0430\u0432\u0442\u043e\u043c\u0430\u0442\u0438\u0437\u0430\u0446|\u0440\u0430\u0437\u0440\u0430\u0431\u043e\u0442\u043a|\u0430\u0440\u0445\u0438\u0442\u0435\u043a\u0442\u0443\u0440|spring|java|frontend|backend|api/i;
const IT_SUPPORT_OFFTOPIC_RE =
  /\u0441\u043f\u043e\u0440\u0442|\u0438\u0437\u043e\u0431\u0440\u0430\u0436\u0435\u043d|\u0431\u0438\u0431\u043b\u0438\u043e\u0442\u0435\u043a|\u0441\u0442\u0443\u0434\u0435\u043d\u0442|\u0430\u0432\u0438\u0430\u043e\u0442\u0440\u044f\u0434|\u043f\u043e\u043b\u0435\u0442|\u0432\u043e\u043a\u0430\u043b\u0438\u0437\u0430\u0446|\u043c\u0435\u0434\u0438\u0446\u0438\u043d|\u0431\u0438\u043e\u043b\u043e\u0433|\u0430\u0433\u0440\u043e\u043f\u0440\u043e\u0434|\u0434\u0435\u0442\u0430\u043b[^\s]*\s+\u043d\u0430\s+\u0431\u0440\u0430\u043a|\u0437\u0430\u043f\u0447\u0430\u0441\u0442|\u0441\u043f\u0435\u0446\u0438\u0430\u043b\u044c\u043d[^\s]*\s+\u0432\u043e\u0435\u043d\u043d[^\s]*\s+\u043e\u043f\u0435\u0440\u0430\u0446|\u0441\u0432\u043e\b/i;

const STOP_WORDS = new Set([
  "пример",
  "примере",
  "анализ",
  "исследование",
  "работа",
  "тема",
  "объект",
  "основы",
  "теория",
  "практика",
  "совершенствование",
  "разработка",
  "оценка",
  "методы",
  "действия",
  "деятельность",
  "индивидуального",
  "предпринимателя",
  "компании",
  "организации",
  "ооо",
  "общество",
  "ограниченной",
  "ответственностью",
  "ип",
  "предприятия",
  "предприятие",
  "базе",
  "рынке",
  "россии",
]);

const NORMAL_STOP_WORDS = new Set([...STOP_WORDS].map((w) => fixMojibakeText(w)));

export function extractTopicKeywords(topic: string): string[] {
  const words =
    fixMojibakeText(topic)
      .toLowerCase()
      .match(/[\p{L}]{4,}/gu) ?? [];
  return [...new Set(words.filter((w) => !STOP_WORDS.has(w) && !NORMAL_STOP_WORDS.has(w)))];
}

function stem(word: string): string {
  const w = word.toLowerCase();
  if (w.length <= 6) return w;
  return w.slice(0, Math.max(5, Math.min(9, w.length - 2)));
}

function topicKeywordHits(topic: string, blob: string): number {
  const keywords = extractTopicKeywords(topic)
    .map(stem)
    .filter((w) => w.length >= 5);
  if (!keywords.length) return 0;

  const normalized = fixMojibakeText(blob).toLowerCase();
  let hits = 0;
  for (const kw of keywords) {
    if (normalized.includes(kw)) hits++;
  }
  return hits;
}

export function isTopicallyGroundedSource(title: string, excerpt: string, topic: string): boolean {
  const blob = fixMojibakeText(`${title} ${excerpt}`);
  return topicKeywordHits(topic, blob) > 0;
}

export function isOffTopicSource(title: string, excerpt: string, topic: string): boolean {
  const blob = fixMojibakeText(`${title} ${excerpt}`).toLowerCase();
  const topicLower = fixMojibakeText(topic).toLowerCase();

  for (const frag of OFF_TOPIC_FRAGMENTS) {
    const normalizedFrag = fixMojibakeText(frag).toLowerCase();
    if (blob.includes(normalizedFrag) && !topicLower.includes(normalizedFrag.trim())) return true;
  }
  return false;
}

export function topicRelevanceScore(
  topic: string,
  domain: string,
  title: string,
  excerpt: string
): number {
  const cleanTopic = fixMojibakeText(topic);
  const cleanTitle = fixMojibakeText(title);
  const cleanExcerpt = fixMojibakeText(excerpt ?? "");
  if (isOffTopicSource(cleanTitle, cleanExcerpt, cleanTopic)) return 0;

  const blob = `${cleanTitle} ${cleanExcerpt}`.toLowerCase();
  const coreHits = topicKeywordHits(cleanTopic, blob);
  if (coreHits === 0) return 0;
  if (domain === "it" && IT_SUPPORT_TOPIC_RE.test(cleanTopic)) {
    if (IT_SUPPORT_OFFTOPIC_RE.test(blob)) return 0;
    if (!IT_SUPPORT_GROUNDING_RE.test(blob) || !IT_SUPPORT_APP_RE.test(blob)) return 0;
  }
  if (domain === "legaltech") {
    if (NORMAL_LEGALTECH_OFFTOPIC_RE.test(blob) && !(NORMAL_LEGALTECH_AI_RE.test(blob) && NORMAL_LEGALTECH_LEGAL_RE.test(blob))) return 0;
    if (!NORMAL_LEGALTECH_AI_RE.test(blob) || !NORMAL_LEGALTECH_LEGAL_RE.test(blob)) return 0;
  }
  if (BUSINESS_DOMAINS.has(domain) && HISTORICAL_OFFTOPIC_RE.test(blob) && !BUSINESS_STRONG_GROUNDING_RE.test(blob)) {
    return 0;
  }
  if (BUSINESS_DOMAINS.has(domain) && coreHits < 2 && !BUSINESS_GROUNDING_RE.test(blob)) {
    return 0;
  }

  const keywords = extractTopicKeywords(cleanTopic);
  let score = 0;

  for (const kw of keywords) {
    if (blob.includes(kw) || blob.includes(stem(kw))) score += 2;
  }
  score += Math.min(6, coreHits * 2);

  const domainRe = NORMAL_DOMAIN_HINTS[domain] ?? NORMAL_DOMAIN_HINTS.general;
  if (domainRe.test(blob)) score += 3;

  if (/doi\.org|elibrary|cyberleninka|audit-it|klerk/i.test(blob)) score += 1;

  if (isRussianSource({ title: cleanTitle, parsedExcerpt: cleanExcerpt })) {
    score += Math.min(4, Math.floor(russianSourceScore({ title: cleanTitle, parsedExcerpt: cleanExcerpt }) / 2));
  }

  return score;
}

export function filterSourcesForTopic<T extends { title: string; parsedExcerpt?: string | null }>(
  sources: T[],
  topic: string,
  domain: string,
  minScore = 4
): T[] {
  const scored = sources
    .map((s) => ({
      s,
      score: topicRelevanceScore(topic, domain, s.title, s.parsedExcerpt ?? ""),
    }))
    .filter((x) => x.score >= minScore)
    .sort((a, b) => b.score - a.score);

  return scored.map((x) => x.s);
}
