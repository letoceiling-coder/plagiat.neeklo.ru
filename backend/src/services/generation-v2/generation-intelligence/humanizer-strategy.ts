// @ts-nocheck
import type { HumanizerStrategy } from "../shared/types/generation-intelligence.types";
import type { WritingPackage } from "../shared/types/writing.types";
import { DEFAULT_HUMANIZER } from "./generation-constants";

export function buildHumanizerStrategy(pkg: WritingPackage): HumanizerStrategy {
  if (pkg.kind === "bibliography") {
    return { ...DEFAULT_HUMANIZER, enabled: false, passCount: 0 };
  }
  const techniques = [...DEFAULT_HUMANIZER.techniques];
  if (pkg.claims.length > 4) techniques.push("passive_active_mix");
  return {
    ...DEFAULT_HUMANIZER,
    passCount: pkg.kind === "section" ? 1 : 0,
    techniques,
    targetHumanScore: pkg.kind === "introduction" ? 0.68 : 0.72,
  };
}
