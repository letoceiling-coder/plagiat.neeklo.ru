/** Источники, недопустимые для ВКР: студенческие сайты, готовые работы, справочники-рефераты */

import { extractResearchObjectRobust, companyShortNameRobust } from "./empirical-guard";

const BLOCKED_DOMAIN_FRAGMENTS = [
  "zaochnik",
  "studfile",
  "studfiles",
  "referat.ru",
  "referatbooks",
  "vkr.ru",
  "dipnote",
  "kursovaya",
  "kursach",
  "kursach37",
  "management.econlib.ru/kursovaya",
  "econlib.ru/kursovaya",
  "studopedia.org",
  "studopedia.ru",
  "studopedia",
  "megaobuchalnik",
  "allbest.ru",
  "studentlib",
  "bibliofond",
  "work5.ru",
  "referatwork",
  "gdz",
  "reshuege",
  "dspace.vlsu.ru",
  "vlsu.ru/bitstream",
  "student-servis",
  "vuzlib",
  "dissercat.com",
  "rosvuz",
  "wikipedia.org",
  "ru.wikipedia.org",
  "wikimedia.org",
  "wikiwand",
  "academic.ru",
  "spravochnick.ru",
  "studwood",
  "revolution.allbest",
  "дцо.рф",
  "xn--d1aux.xn--p1ai",
  "пишем-вкр-сами.рф",
  "diplomsite.ru",
  "super-diplom.ru",
  "ppt-online.org",
];

const BLOCKED_TITLE_PATTERNS = [
  /\bкурсов(?:ая|ой)\s+работ/i,
  /\bреферат\b/i,
  /\bдиплом(?:ная|ной)\s+работ/i,
  /\bготов(?:ая|ые)\s+работ/i,
  /\bскачать\s+работ/i,
  /\bмастер[-\s]?класс:\s*секреты/i,
  /\bвыпускн(?:ая|ой)\s+квалификацион/i,
  /\bмагистер(?:ская|ской)\s+работ/i,
  /\bбакалавр(?:ская|ской)\s+работ/i,
  /\bвыполнила\s+студент/i,
  /\bвыполнил\s+студент/i,
];

const THESIS_MARKERS = /выпускн|диплом|вкр|магистер|бакалавр|курсов|квалификацион/i;

/** Чужая ВКР/диплом по тому же объекту из темы (dlib.rsl.ru и т.п.) */
export function isDuplicateThesisForTopic(
  url: string | null | undefined,
  title: string,
  topic?: string | null
): boolean {
  if (!topic) return false;
  const obj = extractResearchObjectRobust(topic);
  if (!obj) return false;

  const blob = `${url ?? ""} ${title}`.toLowerCase();
  if (!THESIS_MARKERS.test(blob)) return false;

  const short = companyShortNameRobust(obj).toLowerCase();
  if (short.length >= 4 && blob.includes(short)) return true;

  const topicWords = topic
    .toLowerCase()
    .match(/[\p{L}]{5,}/gu)
    ?.filter((w) => !/маркетинг|взаимоотнош|клиент|пример|исследован|работ|компани/.test(w));
  if (topicWords?.some((w) => blob.includes(w))) return true;

  return false;
}

export function isBlockedSource(
  url: string | null | undefined,
  title: string,
  topic?: string | null
): boolean {
  const blob = `${url ?? ""} ${title}`.toLowerCase();
  if (BLOCKED_DOMAIN_FRAGMENTS.some((d) => blob.includes(d))) return true;
  if (BLOCKED_TITLE_PATTERNS.some((re) => re.test(title))) return true;
  if (isDuplicateThesisForTopic(url, title, topic)) return true;
  return false;
}

export function filterBlockedCandidates<T extends { url?: string | null; title: string }>(
  list: T[],
  topic?: string | null
): T[] {
  return list.filter((c) => !isBlockedSource(c.url, c.title, topic));
}
