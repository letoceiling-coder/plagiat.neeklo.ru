// @ts-nocheck
/** Phase 3A.1 — Writer Benchmark & Quality Suite types. */

export const WRITER_QUALITY_PHASE = "3A.1" as const;

export type BenchmarkDirection =
  | "it"
  | "economics"
  | "management"
  | "marketing"
  | "law"
  | "pedagogy"
  | "psychology"
  | "public_admin"
  | "finance"
  | "construction";

export interface GoldenResearchCardStub {
  topic: string;
  domain: string;
  subject: string;
  goal: string;
  researchType: string;
  keyConcepts: string[];
  tasks: string[];
}

export interface GoldenOutlineStub {
  title: string;
  chapters: Array<{ num: number; title: string; sections: string[] }>;
}

export interface GoldenChapterPlanStub {
  chapterNum: number;
  title: string;
  sections: Array<{ num: string; title: string; targetWords: number }>;
}

export interface GoldenWritingPackageExpectations {
  expectedStructure: string[];
  expectedTerminology: string[];
  expectedSections: string[];
  expectedReferencesCount: number;
  targetWords: number;
}

export interface GoldenBenchmarkCase {
  id: string;
  topic: string;
  direction: BenchmarkDirection;
  directionLabel: string;
  researchCard: GoldenResearchCardStub;
  outline: GoldenOutlineStub;
  chapterPlan: GoldenChapterPlanStub;
  expectations: GoldenWritingPackageExpectations;
  phase: typeof WRITER_QUALITY_PHASE;
}

export interface QualityDimensionScores {
  structure: number;
  academicStyle: number;
  completeness: number;
  coverage: number;
  claimsUsage: number;
  evidenceUsage: number;
  terminology: number;
  length: number;
  references: number;
  consistency: number;
  overall: number;
}

export interface SectionQualityResult {
  caseId: string;
  topic: string;
  direction: BenchmarkDirection;
  sectionTitle: string;
  wordCount: number;
  scores: QualityDimensionScores;
  issues: string[];
  passed: boolean;
}

export interface BenchmarkRunResult {
  runId: string;
  startedAt: string;
  finishedAt: string;
  casesTotal: number;
  casesPassed: number;
  casesFailed: number;
  avgOverall: number;
  sections: SectionQualityResult[];
  bestSections: SectionQualityResult[];
  worstSections: SectionQualityResult[];
  durationMs: number;
  writerVersion: string;
  phase: typeof WRITER_QUALITY_PHASE;
}

export interface RegressionRunRecord {
  runId: string;
  at: string;
  avgOverall: number;
  casesPassed: number;
  casesTotal: number;
  deltaFromPrevious: number | null;
  writerVersion: string;
}

export interface QualityMetricsSummary {
  totalRuns: number;
  lastRunId: string | null;
  lastAvgOverall: number | null;
  datasetSize: number;
  directions: number;
  phase: typeof WRITER_QUALITY_PHASE;
}

export interface QualityReport {
  generatedAt: string;
  lastBenchmark: BenchmarkRunResult | null;
  regressionHistory: RegressionRunRecord[];
  metrics: QualityMetricsSummary;
  promptRegressionOk: boolean;
  phase: typeof WRITER_QUALITY_PHASE;
}

export interface WriterQualityOverview {
  phase: typeof WRITER_QUALITY_PHASE;
  datasetSize: number;
  directions: BenchmarkDirection[];
  dimensions: string[];
  lastRun: BenchmarkRunResult | null;
  metrics: QualityMetricsSummary;
}

export interface GoldenOutputRecord {
  caseId: string;
  expectedMinOverall: number;
  snapshotHash: string;
  phase: typeof WRITER_QUALITY_PHASE;
}
