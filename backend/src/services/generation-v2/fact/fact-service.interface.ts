// @ts-nocheck
export interface FactService {
  /** TODO(Phase 4): claim verification pipeline. */
  verifyClaims(projectId: string): Promise<unknown>;
}
