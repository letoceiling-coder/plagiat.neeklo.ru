// @ts-nocheck
export interface MemoryService {
  /** TODO(Phase 3): load/update project memory layers. */
  loadProjectMemory(projectId: string): Promise<Record<string, unknown>>;
  updateProjectMemory(projectId: string, patch: Record<string, unknown>): Promise<void>;
}
