// @ts-nocheck
export interface DocxService {
  /** TODO(Phase 7): DOCX assembly via adapter. */
  buildDocx(projectId: string): Promise<Buffer>;
}
