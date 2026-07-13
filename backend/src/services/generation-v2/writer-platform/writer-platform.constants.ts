// @ts-nocheck
import type { AgentId } from "../shared/types/writer-platform.types";

export const WRITER_PLATFORM_PHASE = "2E" as const;
export const AGENT_CHAIN_VERSION = "2E.1";
export const PROMPT_VERSION_STUB = "prompt-contract@2E.1";
export const MAX_REVISION_CYCLES = 2;
export const WRITER_COST_CAP_USD = 2.0;
export const STUB_AGENT_DELAY_MS = 15;

export const AGENT_CHAIN_ORDER: AgentId[] = [
  "writer",
  "reviewer",
  "fact_checker",
  "citation_validator",
  "consistency_checker",
  "academic_style_checker",
  "terminology_checker",
  "humanizer",
  "quality_gate",
];

export const AGENT_LABELS: Record<AgentId, string> = {
  writer: "Writer",
  reviewer: "Reviewer",
  fact_checker: "Fact Checker",
  citation_validator: "Citation Validator",
  consistency_checker: "Consistency Checker",
  academic_style_checker: "Academic Style Checker",
  terminology_checker: "Terminology Checker",
  humanizer: "Humanizer",
  quality_gate: "Quality Gate",
};

export const ARTIFACT_BY_AGENT: Record<AgentId, string> = {
  writer: "writer_draft",
  reviewer: "reviewer_report",
  fact_checker: "fact_report",
  citation_validator: "citation_report",
  consistency_checker: "consistency_report",
  academic_style_checker: "academic_report",
  terminology_checker: "terminology_report",
  humanizer: "humanizer_report",
  quality_gate: "quality_report",
};
