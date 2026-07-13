// @ts-nocheck
import type { SourceCandidate } from "../../../generation/types";
import { dedupeSources } from "../../adapters/dedupe.adapter";

export function deduplicateCandidates(candidates: SourceCandidate[]): SourceCandidate[] {
  return dedupeSources(candidates);
}

export function candidateKey(c: SourceCandidate): string {
  return `${c.title.toLowerCase().slice(0, 80)}|${c.year ?? ""}|${c.url ?? ""}`;
}
