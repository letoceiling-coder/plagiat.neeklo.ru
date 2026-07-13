// @ts-nocheck
import type { VkrOutlineV2 } from "../shared/types/planning.types";

export function approveOutline(outline: VkrOutlineV2): VkrOutlineV2 {
  return {
    ...outline,
    approvedAt: new Date().toISOString(),
    version: outline.version ?? 1,
  };
}

export function isOutlineApproved(outline: VkrOutlineV2 | null): boolean {
  return Boolean(outline?.approvedAt);
}
