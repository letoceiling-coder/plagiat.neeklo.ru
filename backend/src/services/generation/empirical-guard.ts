/** Эмпирическая достоверность: объект исследования, цитирование, таблицы */

import { inTextCitationFromAuthors } from "./author-names";

const PASSIVE_BANNED =
  /\b(показано|отмечается|отмечено|демонстрируется|установлено|выявлено|подтверждается|свидетельствует о том)\b/gi;

const AI_CLICHE =
  /\b(таким образом|следовательно|важным аспектом является|особое значение имеет|следует отметить|играет важную роль|играет решающую роль|играет ключевую роль|в современном мире|в настоящее время|можно сделать вывод|следует подчеркнуть|необходимо отметить|ключевым элементом|комплексный подход|способствует росту|способствует повышению|позволяет повысить|анализ показал|в условиях высокой конкуренции|в условиях цифровизации|в условиях современной экономики|является важным|представляет собой|системный взгляд|глубокий разбор|практическая значимость результатов|практическая значимость работы|актуальность темы исследования обусловлена|степень разработанности)\b/gi;

const ENGLISH_LEAK =
  /\b(operates|retention rate|predictive analytics|compliance|stockouts|healthy food|FMCG|big data)\b/gi;

const NO_DATA_BANNED =
  /\b(в открытых источниках (?:отсутствуют|не обнаружен)|отсутствуют (?:данные|сведения|показатели)|не обнаружены (?:данные|показатели|сведения)|можно предположить|вероятно применяет|возможно использует|невозможно провести анализ)\b/gi;

const COMPANY_LIKE = /\bООО\s+[«"]?[А-ЯA-ZЁ][^\s,.«»"]{2,40}/gi;

/** «… на примере ООО КУПИШУЗ» / «ИП Инникова …» */
export function extractResearchObject(topic: string): string | null {
  const m =
    topic.match(
      /(?:на\s+примере|объект[:\s]+)\s*(ООО\s+[«"]?[^»",.]+[»"]?|АО\s+[«"]?[^»",.]+[»"]?|ПАО\s+[«"]?[^»",.]+[»"]?|ИП\s+[А-ЯЁ][а-яё]+(?:\s+[А-ЯЁ][а-яё]+){0,3})/i
    ) ??
    topic.match(/(ООО\s+[«"]?[А-ЯA-ZЁ0-9][^»",.\n]{2,40}[»"]?)/i) ??
    topic.match(/(ИП\s+[А-ЯЁ][а-яё]+(?:\s+[А-ЯЁ][а-яё]+){0,3})/i);
  if (!m) return null;
  return m[1].replace(/\s+/g, " ").trim();
}

/** «ООО «КУПИШУЗ»» → «КУПИШУЗ» для поиска */
export function companyShortName(researchObject: string): string {
  return researchObject
    .replace(/^(ООО|АО|ПАО)\s+/i, "")
    .replace(/[«»"]/g, "")
    .trim();
}

export function extractResearchObjectRobust(topic: string): string | null {
  const org = String.raw`(?:\u041e\u041e\u041e|\u0410\u041e|\u041f\u0410\u041e)\s+[«"]?[^»",.\n]{2,80}[»"]?`;
  const ip = String.raw`\u0418\u041f\s+[\u0410-\u042f\u0401][\u0430-\u044f\u0451]+(?:\s+[\u0410-\u042f\u0401][\u0430-\u044f\u0451]+){1,3}`;
  const object = String.raw`(${org}|${ip})`;
  const byExample = new RegExp(String.raw`(?:\u043d\u0430\s+\u043f\u0440\u0438\u043c\u0435\u0440\u0435|\u043e\u0431\u044a\u0435\u043a\u0442[:\s]+)\s*${object}`, "i");
  const direct = new RegExp(object, "i");
  const m = topic.match(byExample) ?? topic.match(direct);
  if (!m) return null;
  return (m[1] ?? m[0]).replace(/\s+/g, " ").replace(/[.,;:]+$/g, "").trim();
}

export function companyShortNameRobust(researchObject: string): string {
  return researchObject
    .replace(/^(?:\u041e\u041e\u041e|\u0410\u041e|\u041f\u0410\u041e|\u0418\u041f)\s+/i, "")
    .replace(/[В«В»«»"]/g, "")
    .trim();
}

export function isEmpiricalChapter(chapterNum: number | null, title: string): boolean {
  if (chapterNum === 2 || chapterNum === 3) return true;
  return /глава\s*2|глава\s*3|анализ|практик|рекомендац|совершенств/i.test(title);
}

export function isTheoryChapter(chapterNum: number | null): boolean {
  return chapterNum === 1;
}

/** Убирает обезличенные конструкции; числа без автора — помечает для удаления fact-guard */
export function polishAcademicStyle(text: string): string {
  let out = text;

  out = out.replace(PASSIVE_BANNED, (match, _p1, offset, s) => {
    const before = s.slice(Math.max(0, offset - 80), offset);
    if (/\([12]\d{3}\)|\d{4}\s*г\.|[А-ЯЁ][а-яё]+\s*\(\d{4}\)/.test(before)) return match;
    return "";
  });

  out = out.replace(/\(\s*(20\d{2})\s*\)/g, "");

  out = out.replace(/\s{2,}/g, " ").replace(/\.\s*\./g, ".").trim();
  return out;
}

export function stripAiCliches(text: string): string {
  return text
    .replace(AI_CLICHE, "")
    .replace(ENGLISH_LEAK, "")
    .replace(NO_DATA_BANNED, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\.\s*,/g, ".")
    .trim();
}

/** Удаляет предложения с запретными «нет данных» / «можно предположить» */
export function stripWeakEmpiricalSentences(text: string): string {
  return text
    .split(/(?<=[.!?…])\s+/)
    .filter((s) => !NO_DATA_BANNED.test(s) && !/\b(можно предположить|вероятно|возможно)\b/i.test(s))
    .join(" ");
}

/** В гл. 2–3 нельзя подменять объект другими компаниями из литературы */
export function stripForeignCompanies(text: string, researchObject: string | null): string {
  if (!researchObject) return text;
  const objNorm = researchObject.toLowerCase().replace(/[«»"]/g, "");

  return text
    .split(/(?<=[.!?…])\s+/)
    .filter((sent) => {
      const companies = sent.match(COMPANY_LIKE) ?? [];
      for (const c of companies) {
        const cn = c.toLowerCase().replace(/[«»"]/g, "");
        if (!objNorm.includes(cn.slice(4).trim()) && !cn.includes(objNorm.replace(/^ооо\s+/i, "").trim())) {
          if (/на\s+примере|опыт\s+компании|компания\s+\S+\s+показала/i.test(sent)) return false;
        }
      }
      return true;
    })
    .join(" ");
}

type SourceBrief = { authors: string[]; title: string; year: number | null; parsedExcerpt: string | null };

function corpusForSource(s: SourceBrief): string {
  return `${s.title} ${s.parsedExcerpt ?? ""} ${s.authors.join(" ")}`.toLowerCase();
}

/** Числа в таблице должны встречаться во фрагменте источника */
export function validateTableAgainstSources(
  headers: string[],
  rows: string[][],
  sources: SourceBrief[],
  sourceRef?: number,
  formula?: string
): { ok: boolean; sourceNote: string } {
  if (formula?.trim()) {
    const f = formula.trim();
    return { ok: true, sourceNote: f.startsWith("Расчёт") ? f : `Источник: ${f}` };
  }
  if (!sourceRef || sourceRef < 1 || sourceRef > sources.length) {
    return { ok: false, sourceNote: "" };
  }

  const src = sources[sourceRef - 1];
  const corpus = corpusForSource(src);
  const blob = `${headers.join(" ")} ${rows.flat().join(" ")}`;
  const nums =
    blob.match(/\d+[,.]?\d*/g)?.filter((n: string) => n.replace(/\D/g, "").length >= 2) ?? [];

  if (!nums.length) {
    return { ok: true, sourceNote: formatSourceNote(src, sourceRef) };
  }

  const grounded = nums.filter((n) => corpus.includes(n.replace(",", ".")) || corpus.includes(n));
  if (grounded.length < Math.ceil(nums.length * 0.5)) {
    return { ok: false, sourceNote: "" };
  }

  return { ok: true, sourceNote: formatSourceNote(src, sourceRef) };
}

function formatSourceNote(s: SourceBrief, ref: number): string {
  const auth = s.authors[0]
    ? inTextCitationFromAuthors(s.authors, s.year)
    : s.title.slice(0, 60);
  return `Источник: [${ref}] ${auth}`;
}

export function buildCitationHint(sources: SourceBrief[]): string {
  return sources
    .slice(0, 15)
    .map((s, i) => {
      const cite = inTextCitationFromAuthors(s.authors, s.year ?? null);
      return `[${i + 1}] цитируй как: ${cite}`;
    })
    .join("\n");
}
