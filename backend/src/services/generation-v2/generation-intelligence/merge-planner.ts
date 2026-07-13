// @ts-nocheck
import type { MergePolicy } from "../shared/types/generation-intelligence.types";
import type { WritingPackage } from "../shared/types/writing.types";
import { DEFAULT_MERGE_POLICY } from "./generation-constants";

export function buildMergePolicy(pkg: WritingPackage): MergePolicy {
  if (pkg.kind === "chapter_summary") {
    return {
      ...DEFAULT_MERGE_POLICY,
      strategy: "chapter_bundle",
      chapterMerge: "section_order",
    };
  }
  if (pkg.kind === "bibliography") {
    return {
      ...DEFAULT_MERGE_POLICY,
      strategy: "sequential_concat",
      dedupeCitations: true,
      preserveSectionBoundaries: false,
    };
  }
  return { ...DEFAULT_MERGE_POLICY };
}

export function mergeTaskOrder(tasks: Array<{ id: string; priority: number }>): string[] {
  return [...tasks].sort((a, b) => a.priority - b.priority).map((t) => t.id);
}
