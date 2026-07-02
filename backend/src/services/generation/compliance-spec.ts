/**
 * Требования листа соответствия Synergy (Лист_соответствия_выполнения_ВКР.docx)
 */
export const COMPLIANCE = {
  font: "Times New Roman",
  bodySizeHalfPoints: 28, // 14 pt
  chapterSizeHalfPoints: 32, // 16 pt
  tableSizeHalfPoints: 28, // 14 pt — как основной текст
  captionSizeHalfPoints: 28,
  lineSpacing: 360, // 1.5
  firstLineIndentMm: 12.5,
  marginMm: { top: 20, bottom: 20, left: 30, right: 15 },
  minSources: 40,
  sourceYearMin: 2023,
  sourceYearMax: 2026,
  targetPagesMin: 65,
  targetWordsMin: 12000,
} as const;

/** Эталонные темы из папки вкр (4 работы + лист соответствия) */
export const BENCHMARK_TOPICS = [
  {
    id: "kupishuz",
    topic: "Маркетинг взаимоотношений с клиентами на примере ООО «КУПИШУЗ»",
    domain: "management" as const,
    referenceFile: "Чичуа Руслан ВКР 18.05.docx",
    targetWords: 13300,
    targetSources: 40,
  },
  {
    id: "postcrossing",
    topic: "Посткроссинг как средство развития познавательного интереса дошкольников",
    domain: "pedagogy" as const,
    referenceFile: "Выпускная_квалификационная_работа.docx",
    targetWords: 13000,
    targetSources: 41,
  },
  {
    id: "jury",
    topic: "Суд с участием присяжных заседателей",
    domain: "law" as const,
    referenceFile: "Суд_с_участием_присяжных_заседателей.docx",
    targetWords: 19800,
    targetSources: 40,
  },
  {
    id: "rssh",
    topic: "Комплексная автоматизация технологических процессов и производств ООО «РСШ»",
    domain: "it" as const,
    referenceFile: "Булгару Сергей ВКР.docx",
    targetWords: 13300,
    targetSources: 36,
  },
];

export type BenchmarkTopic = (typeof BENCHMARK_TOPICS)[number];
