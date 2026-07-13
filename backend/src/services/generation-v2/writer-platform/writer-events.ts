// @ts-nocheck
import type { WriterEventName, WriterEventRecord } from "../shared/types/writer-platform.types";
import type { AgentId } from "../shared/types/writer-platform.types";

let seq = 0;

export function createWriterEvent(
  name: WriterEventName,
  sessionId: string,
  agentId: AgentId | null = null,
  meta?: Record<string, unknown>
): WriterEventRecord {
  seq += 1;
  return {
    id: `wevt-${Date.now()}-${seq}`,
    at: new Date().toISOString(),
    name,
    sessionId,
    agentId,
    meta,
  };
}

export const WRITER_EVENT_CATALOG: Array<{ name: WriterEventName; description: string }> = [
  { name: "WriterStarted", description: "Writer session started (stub)" },
  { name: "WriterCompleted", description: "Writer agent completed" },
  { name: "WriterFailed", description: "Writer chain failed" },
  { name: "ReviewStarted", description: "Review phase started" },
  { name: "ReviewCompleted", description: "Review phase completed" },
  { name: "ValidationStarted", description: "Validation phase started" },
  { name: "ValidationCompleted", description: "Validation phase completed" },
  { name: "QualityPassed", description: "Quality gate passed" },
  { name: "QualityFailed", description: "Quality gate failed" },
  { name: "RetryRequested", description: "Revision retry requested" },
  { name: "RetryFinished", description: "Retry cycle finished" },
];
