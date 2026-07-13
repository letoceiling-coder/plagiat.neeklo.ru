// @ts-nocheck
import type { WriterArtifact, ArtifactKind, AgentId } from "../shared/types/writer-platform.types";
import { ARTIFACT_BY_AGENT, WRITER_PLATFORM_PHASE } from "./writer-platform.constants";

let seq = 0;

export function createStubArtifact(
  agentId: AgentId,
  sessionId: string,
  taskId: string,
  score: number
): WriterArtifact {
  seq += 1;
  const kind = ARTIFACT_BY_AGENT[agentId] as ArtifactKind;
  return {
    id: `art-${agentId}-${Date.now()}-${seq}`,
    kind,
    agentId,
    sessionId,
    taskId,
    payload: {
      stub: true,
      score,
      hasText: false,
      reportType: kind,
      checks: [],
    },
    createdAt: new Date().toISOString(),
    phase: WRITER_PLATFORM_PHASE,
  };
}

export const ARTIFACT_CATALOG: Array<{ kind: ArtifactKind; agentId: AgentId; label: string }> = [
  { kind: "writer_draft", agentId: "writer", label: "Writer Draft" },
  { kind: "reviewer_report", agentId: "reviewer", label: "Reviewer Report" },
  { kind: "fact_report", agentId: "fact_checker", label: "Fact Report" },
  { kind: "citation_report", agentId: "citation_validator", label: "Citation Report" },
  { kind: "consistency_report", agentId: "consistency_checker", label: "Consistency Report" },
  { kind: "academic_report", agentId: "academic_style_checker", label: "Academic Report" },
  { kind: "terminology_report", agentId: "terminology_checker", label: "Terminology Report" },
  { kind: "humanizer_report", agentId: "humanizer", label: "Humanizer Report" },
  { kind: "quality_report", agentId: "quality_gate", label: "Quality Report" },
];
