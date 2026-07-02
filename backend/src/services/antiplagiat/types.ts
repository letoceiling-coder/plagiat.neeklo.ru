import type { DocBlock } from "../extract";
import type { AiSignal, AiSuspiciousSentence } from "./ai-detection";

export type FragmentType = "match" | "citation" | "ai";

export interface AiDetectionSummary {
  aiScore: number; // % текста с признаками генерации ИИ
  verdict: "low" | "medium" | "high";
  confidence: number;
  signals: AiSignal[];
  suspiciousSentences: AiSuspiciousSentence[];
}

export interface ApSource {
  name: string;
  url?: string;
  percent: number; // доля в документе, %
}

export interface ApFragment {
  text: string;
  sourceName?: string;
  percent: number; // вес фрагмента, %
  type: FragmentType;
  reason: string; // точечное объяснение причины
  blockIndex?: number;
  section?: string; // глава/раздел
}

export interface ApResult {
  originality: number; // % оригинальности
  matches: number; // % совпадений
  citations: number; // % цитирований
  selfCitations?: number; // % самоцитирований
  sources: ApSource[];
  fragments: ApFragment[];
  /** Доля текста с признаками генерации ИИ (модуль определения ИИ). */
  ai?: AiDetectionSummary;
  reportPdf?: Buffer; // оригинальный PDF-отчёт Антиплагиата (если есть)
  raw?: unknown;
}

export interface CheckInput {
  text: string;
  blocks: DocBlock[];
  fileBuffer: Buffer;
  fileName: string;
  phase: "before" | "after";
  previous?: ApResult; // результат проверки «до» (для согласованности «после»)
}

export interface AntiplagiatProvider {
  readonly name: string;
  check(input: CheckInput): Promise<ApResult>;
}
