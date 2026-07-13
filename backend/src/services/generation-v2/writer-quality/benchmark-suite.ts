// @ts-nocheck
import type { BenchmarkRunResult, SectionQualityResult } from "../shared/types/writer-quality.types";
import { GOLDEN_DATASET } from "./golden-dataset";
import { buildSyntheticWriterContext } from "./synthetic-context-builder";
import { runWriterMvp } from "../writer-mvp/writer-engine";
import { scoreWriterOutput } from "./quality-scorer";
import { WRITER_QUALITY_PHASE, WRITER_VERSION_TAG } from "./writer-quality.constants";
import { setLastBenchmark } from "./regression-store";

let seq = 0;

function rankSections(sections: SectionQualityResult[], best: boolean): SectionQualityResult[] {
  return [...sections].sort((a, b) => (best ? b.scores.overall - a.scores.overall : a.scores.overall - b.scores.overall)).slice(0, 5);
}

export async function runBenchmarkSuite(options?: { limit?: number }): Promise<BenchmarkRunResult> {
  seq += 1;
  const started = Date.now();
  const startedAt = new Date().toISOString();
  const cases = options?.limit ? GOLDEN_DATASET.slice(0, options.limit) : GOLDEN_DATASET;

  const sections: SectionQualityResult[] = [];

  for (const golden of cases) {
    const ctx = buildSyntheticWriterContext(golden);
    const writerResult = await runWriterMvp(ctx);
    sections.push(scoreWriterOutput(golden, writerResult.output));
  }

  const casesPassed = sections.filter((s) => s.passed).length;
  const avgOverall =
    Math.round((sections.reduce((sum, s) => sum + s.scores.overall, 0) / sections.length) * 10) / 10;

  const result: BenchmarkRunResult = {
    runId: `wq-run-${Date.now()}-${seq}`,
    startedAt,
    finishedAt: new Date().toISOString(),
    casesTotal: sections.length,
    casesPassed,
    casesFailed: sections.length - casesPassed,
    avgOverall,
    sections,
    bestSections: rankSections(sections, true),
    worstSections: rankSections(sections, false),
    durationMs: Date.now() - started,
    writerVersion: WRITER_VERSION_TAG,
    phase: WRITER_QUALITY_PHASE,
  };

  setLastBenchmark(result);
  return result;
}

export async function runRegressionSuite(): Promise<BenchmarkRunResult> {
  return runBenchmarkSuite();
}
