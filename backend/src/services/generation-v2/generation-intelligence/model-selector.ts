// @ts-nocheck
import type { WritingPackage } from "../shared/types/writing.types";
import { MODEL_PROFILE, type ModelProfile } from "./generation-constants";

export interface ModelSelection {
  modelId: string;
  profile: ModelProfile;
  reason: string;
}

export function selectModel(pkg: WritingPackage): ModelSelection {
  if (pkg.kind === "bibliography") {
    return { modelId: MODEL_PROFILE.classify, profile: "classify", reason: "bibliography_listing" };
  }
  if (pkg.kind === "introduction" || pkg.kind === "conclusion" || pkg.kind === "chapter_summary") {
    return { modelId: MODEL_PROFILE.plan, profile: "plan", reason: "structural_section" };
  }
  if (pkg.tokenBudget.used > 5500 || pkg.claims.length > 6) {
    return { modelId: MODEL_PROFILE.write, profile: "write", reason: "heavy_evidence_section" };
  }
  return { modelId: MODEL_PROFILE.write, profile: "write", reason: "standard_section" };
}
