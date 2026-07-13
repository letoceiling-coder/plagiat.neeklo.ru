// @ts-nocheck
export interface KnowledgeService {
  /** TODO(Phase 1): ingest sources, chunks, claims, entities. */
  ingestSource(projectId: string, sourceId: string): Promise<void>;
  getSubgraph(projectId: string, options?: { chapter?: number; limit?: number }): Promise<unknown>;
}
