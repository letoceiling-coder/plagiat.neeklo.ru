// @ts-nocheck
import type { GoldenBenchmarkCase } from "../shared/types/writer-quality.types";
import type { WriterMvpOutput } from "../shared/types/writer-mvp.types";
import { WRITER_QUALITY_PHASE } from "./writer-quality.constants";
import { GOLDEN_DATASET } from "./golden-dataset";

export interface GoldenOutputRecord {
  caseId: string;
  expectedMinOverall: number;
  snapshotHash: string;
  phase: typeof WRITER_QUALITY_PHASE;
}

function hashText(s: string): string {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return `h${Math.abs(h).toString(16)}`;
}

export function buildGoldenOutputs(cases: GoldenBenchmarkCase[]): GoldenOutputRecord[] {
  return cases.map((c) => ({
    caseId: c.id,
    expectedMinOverall: 68,
    snapshotHash: hashText(`${c.id}:${c.topic}:${c.expectations.targetWords}`),
    phase: WRITER_QUALITY_PHASE,
  }));
}

export function matchGoldenOutput(
  golden: GoldenOutputRecord,
  output: WriterMvpOutput,
  overallScore: number
): { ok: boolean; delta: number } {
  const ok = overallScore >= golden.expectedMinOverall;
  return { ok, delta: overallScore - golden.expectedMinOverall };
}

export const GOLDEN_OUTPUTS = buildGoldenOutputs(GOLDEN_DATASET);
