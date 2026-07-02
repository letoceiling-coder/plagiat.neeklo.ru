export type GenerationDomain = "law" | "economics" | "management" | "pedagogy" | "it" | "legaltech" | "general";

export type SourceType =
  | "book"
  | "article"
  | "law"
  | "statistics"
  | "dissertation"
  | "website";

export interface OutlineSection {
  number: string;
  title: string;
  targetPages: number;
}

export interface OutlineChapter {
  number: number;
  title: string;
  targetPages: number;
  sections: OutlineSection[];
  summaryTitle: string;
}

export interface VkrOutline {
  introduction: { title: string; targetPages: number };
  chapters: OutlineChapter[];
  conclusion: { title: string; targetPages: number };
  bibliography: { title: string; minSources: number };
  appendices: Array<{ title: string }>;
}

export interface SourceCandidate {
  provider: string;
  sourceType: SourceType;
  title: string;
  authors: string[];
  year: number | null;
  publisher?: string | null;
  url?: string | null;
  externalId?: string | null;
  metadata?: Record<string, unknown>;
}

export interface TableFigureData {
  headers: string[];
  rows: string[][];
  sourceRef?: number;
  sourceNote?: string;
  formula?: string;
}

export interface ChartFigureData {
  type: "bar" | "line";
  labels: string[];
  series: Array<{ name: string; values: number[] }>;
}

export interface DiagramFigureData {
  nodes: string[];
  edges: Array<{ from: string; to: string; label?: string }>;
}

export const VKR_OUTLINE_TEMPLATE: VkrOutline = {
  introduction: { title: "Введение", targetPages: 3 },
  chapters: [
    {
      number: 1,
      title: "Глава 1. Теоретико-методологические основы исследования",
      targetPages: 25,
      sections: [
        { number: "1.1", title: "Сущность, понятие и основные характеристики предмета исследования", targetPages: 8 },
        { number: "1.2", title: "Нормативно-правовая база и классификация изучаемого явления", targetPages: 8 },
        { number: "1.3", title: "Методика анализа и оценки предмета исследования", targetPages: 8 },
      ],
      summaryTitle: "Выводы по главе 1",
    },
    {
      number: 2,
      title: "Глава 2. Анализ текущего состояния объекта исследования",
      targetPages: 25,
      sections: [
        { number: "2.1", title: "Организационно-экономическая характеристика объекта исследования", targetPages: 8 },
        { number: "2.2", title: "Анализ предмета исследования на базе объекта", targetPages: 9 },
        { number: "2.3", title: "Выявление проблем и недостатков", targetPages: 8 },
      ],
      summaryTitle: "Выводы по главе 2",
    },
    {
      number: 3,
      title: "Глава 3. Разработка рекомендаций и проектных решений",
      targetPages: 25,
      sections: [
        { number: "3.1", title: "Разработка мероприятий по устранению выявленных проблем", targetPages: 9 },
        { number: "3.2", title: "Механизм реализации предложенных мероприятий", targetPages: 8 },
        { number: "3.3", title: "Оценка эффективности предложенных мероприятий", targetPages: 8 },
      ],
      summaryTitle: "Выводы по главе 3",
    },
  ],
  conclusion: { title: "Заключение", targetPages: 3 },
  bibliography: { title: "Список использованных источников", minSources: 40 },
  appendices: [{ title: "Приложение А. Дополнительные материалы" }],
};

/** Академические и открытые источники для поиска литературы */
export const SOURCE_PROVIDERS = [
  { id: "openalex", label: "OpenAlex", types: ["article"] as SourceType[] },
  { id: "crossref", label: "Crossref", types: ["article", "book"] as SourceType[] },
  { id: "cyberleninka", label: "CyberLeninka", types: ["article"] as SourceType[] },
  { id: "elibrary", label: "eLibrary", types: ["article", "dissertation"] as SourceType[] },
  { id: "urait", label: "URAIT", types: ["book"] as SourceType[] },
  { id: "dissercat", label: "DisserCat", types: ["dissertation"] as SourceType[] },
  { id: "pravo", label: "pravo.gov.ru", types: ["law"] as SourceType[] },
  { id: "consultant", label: "КонсультантПлюс", types: ["law"] as SourceType[] },
  { id: "rosstat", label: "Росстат", types: ["statistics"] as SourceType[] },
  { id: "rbc", label: "RBC", types: ["website"] as SourceType[] },
  { id: "vedomosti", label: "Ведомости", types: ["website"] as SourceType[] },
] as const;

export const PARSER_SITES = [
  "urait.ru",
  "elibrary.ru",
  "cyberleninka.ru",
  "www.dissercat.com",
  "pravo.gov.ru",
  "www.consultant.ru",
  "rosstat.gov.ru",
  "www.rbc.ru",
  "www.vedomosti.ru",
  "www1.fips.ru",
  "minfin.gov.ru",
  "www.garant.ru",
] as const;
