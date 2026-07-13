// @ts-nocheck
export interface PassStat {
  passId: string;
  priority: number;
  queriesRun: number;
  candidatesFound: number;
  newCandidates: number;
  durationMs: number;
  providers: string[];
}

export interface SourceDiscoverySummary {
  totalCandidates: number;
  afterDedup: number;
  afterBlocklist: number;
  ranked: number;
  avgScore: number;
  durationMs: number;
  passStats: PassStat[];
}

export interface ScoredSourceCandidate {
  provider: string;
  sourceType: string;
  title: string;
  authors: string[];
  year: number | null;
  publisher?: string | null;
  url?: string | null;
  externalId?: string | null;
  metadata?: Record<string, unknown>;
  discoveryScore: number;
  relevanceScore: number;
  rank: number;
  passId?: string;
}

export interface SourcesListResponse {
  items: ScoredSourceCandidate[];
  status: "pending" | "discovering" | "ready" | "empty";
  summary: SourceDiscoverySummary | null;
  minSources: number;
}
