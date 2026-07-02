import type { ApSource, FragmentType, AiDetectionSummary } from "../antiplagiat/types";
import type { RewriteTechnique } from "../rewrite";

export interface ReportScores {
  originality: number;
  matches: number;
  citations: number;
  selfCitations: number;
  /** % текста с признаками генерации ИИ (модуль определения ИИ). */
  aiScore?: number;
}

export interface DocumentInfo {
  charCount: number;
  wordCount: number;
  sentenceCount: number;
  paragraphCount?: number;
  avgSentenceWords?: number;
  lexicalDiversity?: number;
  personalPronouns?: boolean;
  checkedPercent: number;
  /** Технический номер документа (как в отчёте Антиплагиат). */
  documentNumber?: string;
}

/** Один источник совпадения с расширенными полями (как в отчёте Антиплагиат). */
export interface ReportSource {
  num: number;
  name: string;
  url?: string;
  shareInText: number; // доля в тексте, %
  shareInReport?: number; // доля в отчёте, %
  module?: string; // модуль поиска
  actualOn?: string; // «актуален на»
  note?: string; // комментарий
}

export interface ReportFragment {
  text: string; // исходный проблемный фрагмент
  type: FragmentType;
  reason: string; // точечное объяснение причины
  sourceName?: string;
  percent: number;
  section?: string;
  // Результат рерайта по содержащему блоку:
  resolved: boolean; // был ли фрагмент переработан
  afterText?: string; // переработанный вариант (фрагмент/блок)
  technique?: RewriteTechnique;
}

export interface HeatSection {
  title: string;
  matchPercent: number; // плотность совпадений в разделе, %
}

export interface RewriteSummary {
  totalBlocks: number;
  changedBlocks: number;
  techniques: Record<string, number>;
}

export interface ReportData {
  fileName: string;
  author?: string | null;
  pages: number;
  mode: string;
  createdAt: string;
  targetUniqueness: number;
  documentInfo: DocumentInfo;
  before: ReportScores & { sources: ApSource[] };
  after: ReportScores & { sources: ApSource[] };
  delta: ReportScores;
  fragments: ReportFragment[];
  heatmap: HeatSection[];
  rewriteSummary: RewriteSummary;
  providerAntiplagiat: string;
  providerAi: string;
  /** Модули поиска (как в блоке «Параметры проверки» Антиплагиата). */
  searchModules?: string[];
  /** Расширенная таблица источников «до» (с долями в тексте/в отчёте, модулем). */
  sourcesDetailed?: ReportSource[];
  /** Результат модуля определения ИИ (до / после обработки). */
  aiBefore?: AiDetectionSummary;
  aiAfter?: AiDetectionSummary;
}
