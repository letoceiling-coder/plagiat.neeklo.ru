// @ts-nocheck
export interface TerminologyService {
  /** TODO(Phase 5): terminology consistency pass. */
  normalize(projectId: string): Promise<void>;
}
