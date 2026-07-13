// @ts-nocheck
import type { PipelineStageId } from "../shared/types/pipeline.types";

export const PIPELINE_STAGE_ORDER: Array<{ id: PipelineStageId; label: string }> = [
  { id: "research", label: "Research" },
  { id: "discovery", label: "Discovery" },
  { id: "verification", label: "Verification" },
  { id: "knowledge", label: "Knowledge" },
  { id: "evidence_packs", label: "Evidence Packs" },
  { id: "planning", label: "Planning" },
  { id: "writing_packages", label: "Writing Packages" },
  { id: "generation_intelligence", label: "Generation Intelligence" },
  { id: "execution", label: "Execution" },
  { id: "writer", label: "Writer" },
  { id: "section_merge", label: "Section Merge" },
  { id: "chapter_merge", label: "Chapter Merge" },
  { id: "references", label: "References" },
  { id: "toc", label: "TOC" },
  { id: "docx_export", label: "DOCX Export" },
  { id: "document_validation", label: "Document Validation" },
];

/** Stages executed as a single research subgraph call (1A–1C.4). */
export const RESEARCH_SUBGRAPH_STAGES: PipelineStageId[] = [
  "research",
  "discovery",
  "verification",
  "knowledge",
  "evidence_packs",
];
