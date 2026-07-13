// @ts-nocheck
import type { AntiAiStrategy } from "../shared/types/generation-intelligence.types";
import type { WritingPackage } from "../shared/types/writing.types";
import { DEFAULT_ANTI_AI } from "./generation-constants";

export function buildAntiAiStrategy(pkg: WritingPackage): AntiAiStrategy {
  const minCitations = pkg.kind === "section" ? Math.max(2, Math.min(5, pkg.citations.length)) : 0;
  return {
    ...DEFAULT_ANTI_AI,
    enabled: pkg.kind !== "bibliography",
    minCitationPerSection: minCitations,
    rules:
      pkg.evidence.length >= 3
        ? [...DEFAULT_ANTI_AI.rules]
        : ["terminology_consistency", "structural_variation"],
  };
}
