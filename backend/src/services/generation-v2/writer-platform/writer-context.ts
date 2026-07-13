// @ts-nocheck
import type { WriterContext } from "../shared/types/writer-platform.types";
import { WRITER_PLATFORM_PHASE } from "./writer-platform.constants";

export function buildWriterContext(params: {
  projectId: string;
  taskId: string;
  sessionId: string;
  topic: string;
  sectionTitle: string;
  chapterNum: number;
  writingPackageRef: string;
}): WriterContext {
  return {
    projectId: params.projectId,
    taskId: params.taskId,
    sessionId: params.sessionId,
    topic: params.topic,
    sectionTitle: params.sectionTitle,
    chapterNum: params.chapterNum,
    writingPackageRef: params.writingPackageRef,
    evidencePackRefs: [],
    knowledgeRefs: [],
    phase: WRITER_PLATFORM_PHASE,
  };
}
