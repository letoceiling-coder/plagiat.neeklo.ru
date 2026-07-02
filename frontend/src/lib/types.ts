export type Role = "admin" | "operator";

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  createdAt?: string;
}

export type OrderStatus =
  | "queued"
  | "checking_before"
  | "rewriting"
  | "checking_after"
  | "generating_report"
  | "done"
  | "error";

export type ProcessMode = "uniqueness" | "deai" | "full" | "check_only";

export interface OrderListItem {
  id: string;
  fileName: string;
  fileType: string;
  mode: ProcessMode;
  status: OrderStatus;
  progress: number;
  scoreBefore: number | null;
  scoreAfter: number | null;
  operator: string;
  hasResult: boolean;
  hasReportDetailed: boolean;
  hasReportBefore: boolean;
  hasReportAfter: boolean;
  errorText: string | null;
  createdAt: string;
}

export interface ApSource {
  name: string;
  url?: string;
  percent: number;
}

export type FragmentType = "match" | "citation" | "ai";

export interface ReportFragment {
  text: string;
  type: FragmentType;
  reason: string;
  sourceName?: string;
  percent: number;
  section?: string;
  resolved: boolean;
  afterText?: string;
  technique?: string;
}

export interface ReportScores {
  originality: number;
  matches: number;
  citations: number;
  selfCitations?: number;
}

export interface ReportData {
  fileName: string;
  author?: string | null;
  pages: number;
  mode: string;
  createdAt: string;
  targetUniqueness: number;
  before: ReportScores & { sources: ApSource[] };
  after: ReportScores & { sources: ApSource[] };
  delta: ReportScores;
  fragments: ReportFragment[];
  heatmap: { title: string; matchPercent: number }[];
  rewriteSummary: {
    totalBlocks: number;
    changedBlocks: number;
    techniques: Record<string, number>;
  };
  providerAntiplagiat: string;
  providerAi: string;
}

export interface QueueLog {
  id: string;
  step: string;
  status: string;
  message: string | null;
  createdAt: string;
}

export interface OrderDetail {
  id: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  pages: number;
  author: string | null;
  mode: ProcessMode;
  status: OrderStatus;
  progress: number;
  errorText: string | null;
  scoreBefore: number | null;
  scoreAfter: number | null;
  matchBefore: number | null;
  matchAfter: number | null;
  citationBefore: number | null;
  citationAfter: number | null;
  resultUrl: string | null;
  reportBeforeUrl: string | null;
  reportAfterUrl: string | null;
  reportDetailedUrl: string | null;
  reportData: ReportData | null;
  createdAt: string;
  user?: { name: string; email: string } | null;
  logs: QueueLog[];
}

export interface Stats {
  total: number;
  done: number;
  errored: number;
  processing: number;
  avgBefore: number;
  avgAfter: number;
  avgGain: number;
  topOperators: { userId: string; name: string; count: number; avgAfter: number }[];
}

export interface SettingItem {
  key: string;
  value: string;
  encrypted: boolean;
  hasValue: boolean;
}
