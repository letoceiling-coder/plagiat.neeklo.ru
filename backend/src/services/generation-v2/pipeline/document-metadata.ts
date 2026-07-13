// @ts-nocheck
import type { DocumentMetadata, DocumentValidationResult, PipelineDocument } from "../shared/types/pipeline.types";
import { PIPELINE_PHASE } from "../shared/types/pipeline.types";
import { PIPELINE_VERSION } from "../shared/constants";

export function buildDocumentMetadata(params: {
  topic: string;
  workType: string;
  sectionCount: number;
  chapterCount: number;
  referenceCount: number;
  totalWords: number;
  docxKey: string | null;
  docxUrl: string | null;
  docxSizeBytes: number;
}): DocumentMetadata {
  return {
    author: "VKR Generation V2",
    workType: params.workType,
    pipelineVersion: PIPELINE_VERSION,
    phase: PIPELINE_PHASE,
    generatedAt: new Date().toISOString(),
    sectionCount: params.sectionCount,
    chapterCount: params.chapterCount,
    referenceCount: params.referenceCount,
    totalWords: params.totalWords,
    docxKey: params.docxKey,
    docxUrl: params.docxUrl,
    docxSizeBytes: params.docxSizeBytes,
  };
}

export function validateDocument(doc: PipelineDocument): DocumentValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!doc.body.trim()) errors.push("Document body is empty");
  if (!doc.toc.trim()) warnings.push("TOC is empty");
  if (!doc.references.trim()) warnings.push("References section is empty");
  if (doc.metadata.sectionCount < 1) errors.push("No sections in document");
  if (doc.metadata.totalWords < 500) warnings.push("Document total words below 500");
  if (!doc.metadata.docxKey) warnings.push("DOCX not exported yet");

  return { ok: errors.length === 0, errors, warnings };
}
