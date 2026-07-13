// @ts-nocheck
export const GENERATION_V2_EVENT_TYPES = [
  "ResearchStarted",
  "ResearchCompleted",
  "SourcesReady",
  "PlanReady",
  "SectionWritten",
  "ChapterFinished",
  "QualityGatePassed",
  "QualityGateFailed",
  "ExportReady",
  "WorkflowError",
] as const;

export type GenerationV2EventType = (typeof GENERATION_V2_EVENT_TYPES)[number];
