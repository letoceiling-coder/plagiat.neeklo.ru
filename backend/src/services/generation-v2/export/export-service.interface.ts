// @ts-nocheck
export interface ExportService {
  /** TODO(Phase 7): export orchestration. */
  exportProject(projectId: string): Promise<{ docxUrl?: string; pdfUrl?: string }>;
}
