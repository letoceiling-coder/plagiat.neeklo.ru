// @ts-nocheck
export interface RetrievalService {
  /** TODO(Phase 4): hybrid RAG retrieval. */
  retrieve(projectId: string, query: string, options?: { limit?: number }): Promise<unknown[]>;
}
