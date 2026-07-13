// @ts-nocheck
export interface JournalQuality {
  tier: "vak" | "scopus" | "wos" | "rsci" | "unknown" | "predatory";
  score: number;
}

export interface ScoreBreakdown {
  doiConfidence: number;
  excerptQuality: number;
  topicRelevance: number;
  journalQuality: number;
  publisherScore: number;
  authorScore: number;
  citationCount: number;
  recency: number;
}

export interface SourceVerificationV2 {
  status: "verified" | "rejected" | "pending";
  verifyMethod: string;
  doi: string | null;
  isbn: string | null;
  issn: string | null;
  doiConfidence: number;
  isbnValid: boolean | null;
  issnValid: boolean | null;
  retracted: boolean;
  retractionSource: string | null;
  language: string;
  country: string | null;
  citationCount: number | null;
  journalQuality: JournalQuality;
  publisherScore: number;
  authorScore: number;
  journalScore: number;
  verificationScore: number;
  sourceScore: number;
  scoreBreakdown: ScoreBreakdown;
  warnings: string[];
  explainability: string[];
}

export interface VerifiedSourceItem {
  id: string;
  title: string;
  authors: string[];
  year: number | null;
  publisher: string | null;
  url: string | null;
  provider: string;
  verification: string;
  userExcluded: boolean;
  userPinned: boolean;
  userMandatory: boolean;
  discoveryScore: number;
  verificationV2: SourceVerificationV2 | null;
  verifiedAt: string | null;
}

export interface VerificationListResponse {
  items: VerifiedSourceItem[];
  status: "pending" | "verifying" | "ready";
  report: VerificationReport | null;
}

export interface VerificationReport {
  total: number;
  verified: number;
  rejected: number;
  pending: number;
  avgSourceScore: number;
  avgVerificationMs: number;
  successRate: number;
  durationMs: number;
}

export interface DiscoveryCandidateInput {
  id: string;
  projectId: string;
  title: string;
  authors: string[];
  year: number | null;
  publisher: string | null;
  url: string | null;
  externalId: string | null;
  provider: string;
  sourceType: string;
  parsedExcerpt: string | null;
  scoresJson: unknown;
  metadata: unknown;
}
