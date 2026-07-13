// @ts-nocheck
import type { SectionPlan } from "../shared/types/planning.types";
import type { SectionReadiness, TokenBudget, WritingPackage } from "../shared/types/writing.types";
import { SECTION_READINESS_MIN, WRITER_INPUT_TOKEN_BUDGET } from "./writing-constants";

export function scoreSectionReadiness(pkg: WritingPackage, sectionPlan: SectionPlan | null): SectionReadiness {
  const hasClaims = pkg.claims.length > 0;
  const hasEvidence = pkg.evidence.length > 0;
  const hasSectionPlan = Boolean(sectionPlan?.goal && sectionPlan.scope);
  const tokenWithinBudget = pkg.tokenBudget.used <= WRITER_INPUT_TOKEN_BUDGET;

  let score = 0;
  if (hasSectionPlan) score += 30;
  if (hasClaims) score += 25;
  if (hasEvidence) score += 25;
  if (pkg.citations.length) score += 10;
  if (tokenWithinBudget) score += 10;

  return {
    sectionId: pkg.sectionId,
    sectionKey: `${pkg.chapterNum ?? "x"}.${pkg.sectionNum ?? pkg.kind}`,
    title: pkg.sectionMemory.title,
    score,
    ready: score >= SECTION_READINESS_MIN,
    hasClaims,
    hasEvidence,
    hasSectionPlan,
    tokenWithinBudget,
  };
}

export function computeTokenBudget(pkg: Omit<WritingPackage, "tokenBudget" | "sizeBytes">): TokenBudget {
  const breakdown = {
    cardBrief: pkg.promptPack ? estimatePart(pkg.researchCard) : 0,
    chapterPlan: estimatePart(pkg.chapterPlan),
    sectionPlan: estimatePart(pkg.sectionPlan),
    claims: estimatePart(pkg.claims),
    evidence: estimatePart(pkg.evidence),
    entities: estimatePart(pkg.entities),
    concepts: estimatePart(pkg.concepts),
    citations: estimatePart(pkg.citations),
    memories: estimatePart(pkg.projectMemory) + estimatePart(pkg.researchMemory) + estimatePart(pkg.sectionMemory),
    contextSummary: estimatePart(pkg.contextSummary),
    other: estimatePart(pkg.promptPack),
  };

  const used = Object.values(breakdown).reduce((a, b) => a + b, 0);
  return {
    total: WRITER_INPUT_TOKEN_BUDGET,
    used,
    remaining: Math.max(0, WRITER_INPUT_TOKEN_BUDGET - used),
    maxOutput: 8192,
    breakdown,
  };
}

function estimatePart(value: unknown): number {
  if (value == null) return 0;
  try {
    return Math.ceil(JSON.stringify(value).length / 4);
  } catch {
    return 0;
  }
}
