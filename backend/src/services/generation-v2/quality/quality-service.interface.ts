// @ts-nocheck
export interface QualityService {
  /** TODO(Phase 5): quality gate rules execution. */
  runQualityGate(projectId: string): Promise<{ passed: boolean; report: unknown }>;
}
