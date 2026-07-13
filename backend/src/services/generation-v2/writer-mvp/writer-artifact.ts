// @ts-nocheck
import type { WriterMvpArtifact, WriterMvpOutput } from "../shared/types/writer-mvp.types";
import type { WriterProviderJsonPayload } from "../shared/types/writer-mvp.types";
import type { WriterInput } from "../shared/types/writer-platform.types";
import { WRITER_MVP_MODEL, WRITER_MVP_PHASE } from "./writer-mvp.constants";
import { countWords, estimateQualityStub } from "./stub-section-generator";
import type { WritingPackage } from "../shared/types/writing.types";

let seq = 0;

export function createWriterMvpArtifact(
  payload: WriterProviderJsonPayload,
  writerInput: WriterInput,
  model: string
): WriterMvpArtifact {
  seq += 1;
  return {
    id: `wart-${Date.now()}-${seq}`,
    kind: "writer_draft",
    sectionId: payload.sectionId,
    taskId: writerInput.taskId,
    projectId: writerInput.projectId,
    generatedText: payload.generatedText,
    citationsUsed: payload.citationsUsed,
    claimsCovered: payload.claimsCovered,
    model,
    createdAt: new Date().toISOString(),
    phase: WRITER_MVP_PHASE,
  };
}

export function buildWriterMvpOutput(
  payload: WriterProviderJsonPayload,
  writerInput: WriterInput,
  pkg: WritingPackage,
  artifactId: string,
  tokenUsage: { input: number; output: number; total: number },
  elapsedTime: number,
  model: string
): WriterMvpOutput {
  const wordCount = countWords(payload.generatedText);
  return {
    generatedText: payload.generatedText,
    sectionId: payload.sectionId,
    citationsUsed: payload.citationsUsed,
    claimsCovered: payload.claimsCovered,
    tokenUsage,
    elapsedTime,
    model,
    qualityStub: estimateQualityStub(pkg, wordCount),
    artifactId,
    taskId: writerInput.taskId,
    projectId: writerInput.projectId,
    chapterNum: writerInput.chapterNum,
    sectionTitle: pkg.sectionMemory.title,
    wordCount,
    phase: WRITER_MVP_PHASE,
  };
}
