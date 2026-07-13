// @ts-nocheck
import type { BenchmarkDirection } from "../shared/types/writer-quality.types";

export const WRITER_QUALITY_PHASE = "3A.1" as const;
export const WRITER_VERSION_TAG = "writer-mvp@3C";
export const DATASET_SIZE = 100;
export const TOPICS_PER_DIRECTION = 10;

export const DIRECTION_LABELS: Record<BenchmarkDirection, string> = {
  it: "IT",
  economics: "Экономика",
  management: "Менеджмент",
  marketing: "Маркетинг",
  law: "Юриспруденция",
  pedagogy: "Педагогика",
  psychology: "Психология",
  public_admin: "Государственное управление",
  finance: "Финансы",
  construction: "Строительство",
};

export const DIRECTIONS: BenchmarkDirection[] = [
  "it",
  "economics",
  "management",
  "marketing",
  "law",
  "pedagogy",
  "psychology",
  "public_admin",
  "finance",
  "construction",
];

export const QUALITY_DIMENSIONS = [
  "structure",
  "academicStyle",
  "completeness",
  "coverage",
  "claimsUsage",
  "evidenceUsage",
  "terminology",
  "length",
  "references",
  "consistency",
  "overall",
] as const;

export const OVERALL_PASS_THRESHOLD = 70;
