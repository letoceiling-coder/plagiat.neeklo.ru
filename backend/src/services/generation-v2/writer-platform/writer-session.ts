// @ts-nocheck
import type { WriterSession, WriterState, WriterExecution } from "../shared/types/writer-platform.types";
import { WRITER_PLATFORM_PHASE } from "./writer-platform.constants";

let seq = 0;

export function createWriterSession(projectId: string, taskId: string): WriterSession {
  seq += 1;
  const now = new Date().toISOString();
  return {
    id: `wsess-${Date.now()}-${seq}`,
    projectId,
    taskId,
    state: "Idle",
    execution: null,
    createdAt: now,
    updatedAt: now,
    phase: WRITER_PLATFORM_PHASE,
  };
}

export function updateSessionState(session: WriterSession, state: WriterState, execution: WriterExecution | null): WriterSession {
  return {
    ...session,
    state,
    execution,
    updatedAt: new Date().toISOString(),
  };
}
