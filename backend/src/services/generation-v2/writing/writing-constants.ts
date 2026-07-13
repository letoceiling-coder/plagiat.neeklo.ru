// @ts-nocheck
export const WRITING_READINESS_THRESHOLD = 55;
export const SECTION_READINESS_MIN = 50;
export const WRITER_INPUT_TOKEN_BUDGET = 7000;
export const WRITER_MAX_OUTPUT_TOKENS = 8192;
export const CHARS_PER_TOKEN = 4;

export const TOKEN_BUDGET_ALLOCATION = {
  cardBrief: 400,
  chapterPlan: 600,
  sectionPlan: 350,
  claims: 800,
  evidence: 3200,
  entities: 300,
  concepts: 300,
  citations: 500,
  memories: 600,
  contextSummary: 400,
} as const;

export const SECTION_PRIORITY: Record<string, number> = {
  introduction: 10,
  section: 50,
  chapter_summary: 80,
  conclusion: 90,
  bibliography: 100,
};
