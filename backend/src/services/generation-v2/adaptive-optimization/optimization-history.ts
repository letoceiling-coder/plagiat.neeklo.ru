// @ts-nocheck
import type { OptimizationHistoryEntry } from "../shared/types/adaptive-optimization.types";
import { appendHistory, listHistory } from "./optimization-store";

export function appendHistoryEntry(entry: OptimizationHistoryEntry): void {
  appendHistory(entry);
}

export function getOptimizationHistory(limit = 100): OptimizationHistoryEntry[] {
  return listHistory().slice(0, limit);
}

export function getHistoryByCandidate(candidateId: string): OptimizationHistoryEntry[] {
  return listHistory().filter((e) => e.candidateId === candidateId);
}
