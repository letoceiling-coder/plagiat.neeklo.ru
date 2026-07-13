// @ts-nocheck
import type { SourceCandidate } from "../../../generation/types";
import { filterBlockedCandidates } from "../../adapters/blocklist.adapter";

export function applyBlocklist(candidates: SourceCandidate[], topic: string): SourceCandidate[] {
  return filterBlockedCandidates(candidates, topic);
}
