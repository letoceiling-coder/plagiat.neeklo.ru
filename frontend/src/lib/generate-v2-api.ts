const API = import.meta.env.VITE_API_URL ?? "";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}/api/generate/v2${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export interface ResearchCardData {
  domain: string;
  subdomain: string;
  academicField: string;
  speciality: string;
  specialization: string;
  object: string | null;
  subject: string;
  goal: string;
  tasks: string[];
  methods: string[];
  researchType: string;
  researchQuestions: string[];
  hypothesis: string | null;
  novelty: string;
  practicalValue: string;
  limitations: string[];
  expectedResults: string[];
  practicalPart: string;
  experimentType: string;
  keyConcepts: string[];
  keywords: string[];
  technologies: string[];
  requiredStandards: string[];
  requiredLaws: string[];
  legalBase: string[];
  expectedStructure: string;
  version: number;
  approvedAt: string | null;
}

export interface ResearchCardResponse {
  card: ResearchCardData | null;
  ontology: unknown;
  conceptGraph: unknown;
  searchGraph: unknown;
  searchPlan: unknown;
  status: "building" | "ready" | "approved";
  sourcesPreview: { count: number; avgScore: number | null };
}

export async function getV2Health() {
  return request<{ ok: boolean; pipelineVersion: string; phase: string }>("/health");
}

export async function startGenerationV2(topic: string) {
  return request<{ id: string; status: string; pipelineVersion: string }>("/", {
    method: "POST",
    body: JSON.stringify({ topic, workType: "vkr" }),
  });
}

export async function getV2ProjectStatus(id: string) {
  return request<{ id: string; status: string; progress: number; workflowState: string }>(`/${id}/status`);
}

export async function getV2ResearchCard(id: string) {
  return request<ResearchCardResponse>(`/${id}/research-card`);
}

export async function saveV2ResearchCard(id: string, card: Partial<ResearchCardData>) {
  return request<{ ok: boolean; version: number }>(`/${id}/research-card`, {
    method: "PUT",
    body: JSON.stringify({ card }),
  });
}

export async function approveV2ResearchCard(id: string) {
  return request<{ ok: boolean; status: string }>(`/${id}/research-card/approve`, { method: "POST" });
}

export interface ScoredSourceItem {
  rank: number;
  title: string;
  authors: string[];
  year: number | null;
  provider: string;
  url?: string | null;
  discoveryScore: number;
  relevanceScore: number;
  passId?: string;
}

export async function getV2Sources(id: string) {
  return request<{
    items: ScoredSourceItem[];
    status: "pending" | "discovering" | "ready" | "empty";
    summary: {
      ranked: number;
      avgScore: number;
      durationMs: number;
      qualityRatio?: number;
    } | null;
    minSources: number;
  }>(`/${id}/sources`);
}

export interface SourceVerificationV2 {
  status: "verified" | "rejected" | "pending";
  verifyMethod: string;
  doiConfidence: number;
  retracted: boolean;
  sourceScore: number;
  verificationScore: number;
  publisherScore: number;
  authorScore: number;
  journalScore: number;
  language: string;
  country: string | null;
  citationCount: number | null;
  journalQuality: { tier: string; score: number };
  warnings: string[];
  explainability: string[];
  scoreBreakdown: Record<string, number>;
  retractionSource?: string | null;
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

export async function getV2SourcesVerification(id: string) {
  return request<{
    items: VerifiedSourceItem[];
    status: "pending" | "verifying" | "ready";
    report: VerificationReport | null;
  }>(`/${id}/sources/verification`);
}

export async function runV2SourcesVerification(id: string) {
  return request<{
    ok: boolean;
    report: VerificationReport;
    items: VerifiedSourceItem[];
    status: "pending" | "verifying" | "ready";
  }>(`/${id}/sources/verification/run`, { method: "POST" });
}

export async function patchV2SourceFlags(
  projectId: string,
  sourceId: string,
  flags: { userExcluded?: boolean; userPinned?: boolean; userMandatory?: boolean }
) {
  return request<{ ok: boolean; item: VerifiedSourceItem }>(`/${projectId}/sources/${sourceId}`, {
    method: "PATCH",
    body: JSON.stringify(flags),
  });
}

export interface KnowledgeListItem {
  id: string;
  sourceId: string;
  sourceTitle: string;
  summary: string;
  status: string;
  sourceScore: number;
  claimCount: number;
  entityCount: number;
  conceptCount: number;
  relationCount: number;
  evidenceCount: number;
  ingestedAt: string;
}

export interface KnowledgeMetrics {
  knowledgeObjects: number;
  claims: number;
  entities: number;
  relations: number;
  concepts: number;
  evidence: number;
  avgClaimsPerSource: number;
  avgEntitiesPerSource: number;
  avgRelationsPerSource: number;
  ingestDurationMs: number | null;
  canonicalEntities?: number;
  aliases?: number;
  mergedClaims?: number;
  contradictions?: number;
  duplicateKnowledge?: number;
  graphNodes?: number;
  graphEdges?: number;
}

export interface NormalizationMetrics {
  mergedClaims: number;
  mergedEvidence: number;
  canonicalEntities: number;
  aliases: number;
  contradictions: number;
  duplicateKnowledge: number;
  graphNodes: number;
  graphEdges: number;
  valid: boolean;
}

export interface KnowledgeValidationReport {
  valid: boolean;
  errors: Array<{ code: string; message: string }>;
  warnings: Array<{ code: string; message: string }>;
}

export interface KnowledgeGraphSnapshot {
  nodes: Array<{ id: string; kind: string; label: string }>;
  edges: Array<{ from: string; to: string; relType: string }>;
  contradictions: Array<{ claimAId: string; claimBId: string; reason: string; severity: string }>;
  duplicates: Array<{ sourceAId: string; sourceBId: string; similarity: number }>;
}

export interface KnowledgeObject {
  id: string;
  summary: string;
  claims: Array<{ id: string; text: string; type: string }>;
  entities: Array<{ id: string; label: string; entityType: string }>;
  concepts: Array<{ id: string; label: string }>;
  relations: Array<{ fromKind: string; relType: string; toKind: string }>;
  evidence: Array<{ excerpt: string; matchScore: number }>;
}

export async function getV2Knowledge(id: string) {
  return request<{
    items: KnowledgeListItem[];
    status: "pending" | "ingesting" | "ready" | "empty";
    metrics: KnowledgeMetrics | null;
  }>(`/${id}/knowledge`);
}

export async function getV2KnowledgeMetrics(id: string) {
  return request<KnowledgeMetrics>(`/${id}/knowledge/metrics`);
}

export async function getV2KnowledgeDetail(projectId: string, sourceId: string) {
  return request<{ object: KnowledgeObject }>(`/${projectId}/knowledge/${sourceId}`);
}

export async function runV2KnowledgeExtraction(id: string) {
  return request<{
    ok: boolean;
    stats: KnowledgeMetrics;
    items: KnowledgeListItem[];
    status: "pending" | "ingesting" | "ready" | "empty";
    metrics: KnowledgeMetrics | null;
  }>(`/${id}/knowledge/run`, { method: "POST" });
}

export async function getV2KnowledgeNormalization(id: string) {
  return request<{
    status: "pending" | "normalizing" | "ready";
    metrics: NormalizationMetrics | null;
    validation: KnowledgeValidationReport | null;
  }>(`/${id}/knowledge/normalization`);
}

export async function getV2KnowledgeGraph(id: string) {
  return request<{
    graph: KnowledgeGraphSnapshot;
    metrics: NormalizationMetrics | null;
    validation: KnowledgeValidationReport | null;
  }>(`/${id}/knowledge/graph`);
}

export async function getV2KnowledgeValidation(id: string) {
  return request<KnowledgeValidationReport>(`/${id}/knowledge/validation`);
}

export async function runV2KnowledgeNormalization(id: string) {
  return request<{
    ok: boolean;
    stats: NormalizationMetrics;
    graph: { graph: KnowledgeGraphSnapshot; metrics: NormalizationMetrics | null; validation: KnowledgeValidationReport | null };
  }>(`/${id}/knowledge/normalize/run`, { method: "POST" });
}

export interface EvidencePackItem {
  id: string;
  packType: string;
  packKey: string;
  topic: string;
  summary: string;
  confidence: number;
  coverage: number;
  rankedScore: number;
  claimCount: number;
  evidenceCount: number;
  citationCount: number;
}

export interface EvidencePackStats {
  packCount: number;
  topicPacks: number;
  chapterPacks: number;
  sourcePacks: number;
  coverage: number;
  avgConfidence: number;
  knowledgeCompleteness: number;
  missingKnowledge: Array<{ kind: string; label: string; reason: string }>;
  durationMs: number;
}

export interface EvidencePackV2 {
  id: string;
  packType: string;
  topic: string;
  summary: string;
  claims: Array<{ id: string; text: string; confidence: number; rankScore: number }>;
  evidence: Array<{ id: string; excerpt: string; rankScore: number }>;
  citations: Array<{ label: string; sourceId: string; title: string }>;
  confidence: number;
  coverage: number;
}

export async function getV2EvidencePacks(id: string) {
  return request<{ items: EvidencePackItem[]; status: string; stats: EvidencePackStats | null }>(`/${id}/evidence-packs`);
}

export async function getV2EvidencePackDetail(projectId: string, packId: string) {
  return request<{ pack: EvidencePackV2 }>(`/${projectId}/evidence-packs/${packId}`);
}

export async function runV2EvidencePacksBuild(id: string) {
  return request<{ ok: boolean; stats: EvidencePackStats; items: EvidencePackItem[]; status: string }>(
    `/${id}/evidence-packs/run`,
    { method: "POST" }
  );
}

export interface ResearchReadinessMetrics {
  readinessScore: number;
  threshold: number;
  passed: boolean;
  taskCoverage: number;
  objectiveCoverage: number;
  evidenceCoverage: number;
  citationCoverage: number;
  evidenceDiversity: number;
  sourceBalance: number;
  chapterReadinessAvg: number;
  researchCompleteness: number;
  verifiedSources: number;
  minSources: number;
  durationMs: number;
  phase: "1C.4";
}

export interface ChapterReadinessItem {
  chapterNum: number;
  packKey: string;
  title: string;
  score: number;
  coverage: number;
  confidence: number;
  claimCount: number;
  evidenceCount: number;
  citationCount: number;
  ready: boolean;
}

export interface MissingEvidenceItem {
  kind: string;
  label: string;
  reason: string;
  chapterNum?: number;
}

export interface SourceBalanceEntry {
  sourceId: string;
  title: string;
  provider: string;
  claimCount: number;
  evidenceCount: number;
  share: number;
}

export interface ResearchReadinessReport {
  projectId: string;
  topic: string;
  readinessScore: number;
  threshold: number;
  passed: boolean;
  metrics: ResearchReadinessMetrics;
  chapterReadiness: ChapterReadinessItem[];
  missingEvidence: MissingEvidenceItem[];
  sourceBalance: {
    score: number;
    balanceRatio: number;
    dominantShare: number;
    underrepresented: SourceBalanceEntry[];
    distribution: SourceBalanceEntry[];
  };
  decision: { action: string; proceed: boolean; reason: string };
  generatedAt: string;
}

export async function getV2ResearchReadiness(id: string) {
  return request<{
    status: string;
    report: ResearchReadinessReport | null;
    metrics: ResearchReadinessMetrics | null;
    decision: { action: string; proceed: boolean; reason: string } | null;
  }>(`/${id}/research/readiness`);
}

export async function getV2ResearchReadinessMetrics(id: string) {
  return request<ResearchReadinessMetrics>(`/${id}/research/readiness/metrics`);
}

export async function runV2ResearchReadiness(id: string) {
  return request<{ ok: boolean; metrics: ResearchReadinessMetrics; decision: { action: string; reason: string }; report: ResearchReadinessReport }>(
    `/${id}/research/readiness/run`,
    { method: "POST" }
  );
}

export interface SectionPlanItem {
  sectionNum: string;
  title: string;
  goal: string;
  scope: string;
  expectedClaims: string[];
  expectedEvidencePacks: string[];
  expectedConcepts: string[];
  expectedEntities: string[];
  expectedCitations: string[];
  expectedTables: Array<{ caption: string; purpose: string }>;
  expectedFigures: Array<{ kind: string; caption: string; purpose: string }>;
  expectedConclusion: string;
  targetWords: number;
}

export interface ChapterPlanV2 {
  chapterNum: number;
  title: string;
  goal: string;
  expectedOutcome: string;
  sections: SectionPlanItem[];
  expectedClaims: string[];
  expectedEvidence: string[];
  expectedSources: string[];
  readinessScore: number;
  evidencePackKey: string | null;
  status: string;
}

export interface VkrOutlineV2 {
  introduction: { title: string; targetPages: number };
  chapters: Array<{
    number: number;
    title: string;
    targetPages: number;
    sections: Array<{ number: string; title: string; targetPages: number }>;
    summaryTitle: string;
  }>;
  conclusion: { title: string; targetPages: number };
  bibliography: { title: string; minSources: number };
  version: number;
  approvedAt: string | null;
}

export interface PlanningMetrics {
  outlineScore: number;
  outlineVersion: number;
  chapterPlans: number;
  sectionPlans: number;
  criticIterations: number;
  criticIssuesResolved: number;
  validationOk: boolean;
  approvalStatus: string;
  chapterReadinessAvg: number;
  durationMs: number;
  phase: "2A";
}

export interface PlanningApiResponse {
  status: string;
  outline: VkrOutlineV2 | null;
  chapterPlans: ChapterPlanV2[];
  metrics: PlanningMetrics | null;
  validation: { ok: boolean; sectionCoverage: number } | null;
  outlineScore: number | null;
  topic: string;
  researchCardSummary: { goal: string; object: string | null; researchQuestions: string[] } | null;
}

export async function getV2Plan(id: string) {
  return request<PlanningApiResponse>(`/${id}/plan`);
}

export async function getV2PlanMetrics(id: string) {
  return request<PlanningMetrics>(`/${id}/plan/metrics`);
}

export async function runV2Planning(id: string) {
  return request<{ ok: boolean; metrics: PlanningMetrics; outlineScore: number; plan: PlanningApiResponse }>(
    `/${id}/plan/run`,
    { method: "POST" }
  );
}

export async function approveV2Plan(id: string) {
  return request<{ ok: boolean; outline: VkrOutlineV2; approvedAt: string | null }>(`/${id}/plan/approve`, { method: "POST" });
}

export interface WritingReadinessReport {
  score: number;
  threshold: number;
  passed: boolean;
  sectionReadinessAvg: number;
  sectionsReady: number;
  sectionsTotal: number;
  chaptersReady: number;
}

export interface WritingMetrics {
  writingReadinessScore: number;
  chapterPackages: number;
  sectionPackages: number;
  avgPackageSizeBytes: number;
  totalTokenBudget: number;
  avgTokenUsed: number;
  avgTokenRemaining: number;
  validationOk: boolean;
  phase: "2B";
}

export interface ChapterWritingPackageItem {
  chapterNum: number;
  title: string;
  readinessScore: number;
  sizeBytes: number;
  sections: Array<{
    sectionNum: number | null;
    title: string;
    tokenUsed: number;
    tokenRemaining: number;
    sizeBytes: number;
    claimsCount: number;
    evidenceCount: number;
  }>;
}

export interface WritingApiResponse {
  status: string;
  readiness: WritingReadinessReport | null;
  chapterPackages: ChapterWritingPackageItem[];
  metrics: WritingMetrics | null;
}

export async function getV2WritingPackages(id: string) {
  return request<WritingApiResponse>(`/${id}/writing/packages`);
}

export async function getV2WritingMetrics(id: string) {
  return request<WritingMetrics>(`/${id}/writing/metrics`);
}

export async function runV2WritingPrep(id: string) {
  return request<{ ok: boolean; readiness: WritingReadinessReport; metrics: WritingMetrics }>(`/${id}/writing/run`, {
    method: "POST",
  });
}

export interface GenerationTaskItem {
  id: string;
  title: string;
  chapterNum: number | null;
  targetModel: string;
  expectedLength: number;
  estimatedCostUsd: number;
  estimatedTimeMs: number;
  priority: number;
  dependencies: number;
}

export interface TokenDistribution {
  totalInput: number;
  totalOutput: number;
  avgInputPerTask: number;
  avgOutputPerTask: number;
  byChapter: Record<string, { input: number; output: number }>;
}

export interface GenerationMetrics {
  taskCount: number;
  totalEstimatedCostUsd: number;
  totalEstimatedTimeMs: number;
  parallelWaves: number;
  criticalPathMs: number;
  tokenDistribution: TokenDistribution;
  modelsUsed: Record<string, number>;
  validationOk: boolean;
  phase: "2C";
}

export interface GenerationTasksResponse {
  status: string;
  tasks: Array<{
    id: string;
    targetModel: string;
    expectedLength: number;
    estimatedCostUsd: number;
    estimatedTimeMs: number;
    priority: number;
    dependencies: string[];
    dagNodeId: string;
    writingPackage: { sectionMemory: { title: string }; chapterNum: number | null };
  }>;
  dag: { parallelWaves: number; criticalPathMs: number; nodes: unknown[] } | null;
  metrics: GenerationMetrics | null;
}

export async function getV2GenerationTasks(id: string) {
  return request<GenerationTasksResponse>(`/${id}/generation/tasks`);
}

export async function getV2GenerationMetrics(id: string) {
  return request<GenerationMetrics>(`/${id}/generation/metrics`);
}

export async function runV2GenerationIntelligence(id: string) {
  return request<{ ok: boolean; metrics: GenerationMetrics; tasks: unknown[] }>(`/${id}/generation/plan/run`, {
    method: "POST",
  });
}

export type TaskExecutionState =
  | "Created"
  | "Queued"
  | "WaitingDependencies"
  | "Ready"
  | "Running"
  | "Completed"
  | "Failed"
  | "Retrying"
  | "Cancelled"
  | "Merged"
  | "Finished";

export type ExecutionWorkflowStatus = "idle" | "running" | "paused" | "cancelled" | "finished" | "failed";

export interface ExecutionProgress {
  percentComplete: number;
  tasksCompleted: number;
  tasksRunning: number;
  tasksQueued: number;
  tasksFailed: number;
  tasksTotal: number;
  etaMs: number;
  criticalPathMs: number;
}

export interface ExecutionMetrics {
  taskCount: number;
  avgRunTimeMs: number;
  avgQueueTimeMs: number;
  maxQueueTimeMs: number;
  criticalPathMs: number;
  retryCount: number;
  failureRate: number;
  parallelism: number;
  estimatedCostUsd: number;
  sectionTasks: number;
  mergeTasks: number;
  phase: "2D";
}

export interface ExecutionTaskRow {
  id: string;
  kind: string;
  label: string;
  state: TaskExecutionState;
  targetModel: string;
  retryCount: number;
  maxRetries: number;
}

export interface ExecutionLogRow {
  id: string;
  at: string;
  action: string;
  taskId: string | null;
  message: string;
}

export interface ExecutionApiData {
  status: ExecutionWorkflowStatus;
  progress: ExecutionProgress;
  tasks: ExecutionTaskRow[];
  dag: {
    nodes: Array<{ id: string; label: string; state: TaskExecutionState; kind: string }>;
    edges: Array<{ from: string; to: string; kind: string }>;
    parallelWaves: number;
    criticalPathMs: number;
  } | null;
  metrics: ExecutionMetrics;
  logs: ExecutionLogRow[];
}

export async function getV2Execution(id: string) {
  return request<ExecutionApiData>(`/${id}/execution`);
}

export async function getV2ExecutionDag(id: string) {
  return request<ExecutionApiData["dag"]>(`/${id}/execution/dag`);
}

export async function getV2ExecutionLogs(id: string) {
  return request<{ logs: ExecutionLogRow[]; total: number }>(`/${id}/execution/logs`);
}

export async function getV2ExecutionMetrics(id: string) {
  return request<ExecutionMetrics>(`/${id}/execution/metrics`);
}

export async function runV2Execution(id: string) {
  return request<{ ok: boolean; status: ExecutionWorkflowStatus; progress: ExecutionProgress; metrics: ExecutionMetrics }>(
    `/${id}/execution/run`,
    { method: "POST" }
  );
}

export async function pauseV2Execution(id: string) {
  return request<ExecutionApiData>(`/${id}/execution/pause`, { method: "POST" });
}

export async function resumeV2Execution(id: string) {
  return request<{ ok: boolean; status: ExecutionWorkflowStatus; progress: ExecutionProgress }>(`/${id}/execution/resume`, {
    method: "POST",
  });
}

export async function cancelV2Execution(id: string) {
  return request<ExecutionApiData>(`/${id}/execution/cancel`, { method: "POST" });
}

export interface WriterPlatformData {
  phase: "2E";
  status: string;
  agentCount: number;
  llmEnabled: false;
  textGenerationEnabled: false;
  validation: { ok: boolean; errors: unknown[]; warnings: unknown[] };
  artifacts: Array<{ kind: string; agentId: string; label: string }>;
  lastRun: {
    session: { id: string; state: string; taskId: string };
    execution: {
      state: string;
      statistics: { agentsRun: number; retryCount: number; totalDurationMs: number };
      quality: { overallScore: number; qualityGatePassed: boolean } | null;
      cost: { estimatedUsd: number };
      artifacts: Array<{ id: string; kind: string; payload: Record<string, unknown> }>;
    };
  } | null;
}

export async function getV2WriterPlatform(projectId?: string) {
  return request<WriterPlatformData>(projectId ? `/${projectId}/writer-platform` : "/writer-platform");
}

export async function getV2WriterPlatformContracts() {
  return request<{ agents: Array<{ agentId: string; label: string; role: string; inputSchema: unknown[]; outputSchema: unknown[]; artifactKind: string }> }>(
    "/writer-platform/contracts"
  );
}

export async function getV2WriterPlatformAgents() {
  return request<{ chain: Array<{ order: number; agentId: string; label: string }>; contracts: unknown[] }>(
    "/writer-platform/agents"
  );
}

export async function getV2WriterPlatformStateMachine() {
  return request<{ states: string[]; transitions: unknown[]; initial: string; terminal: string[] }>(
    "/writer-platform/state-machine"
  );
}

export async function getV2WriterPlatformEvents() {
  return request<{ events: Array<{ name: string; description: string }> }>("/writer-platform/events");
}

export async function getV2WriterPlatformMetrics() {
  return request<{ sessionsTotal: number; agentsRegistered: number; estimatedCostUsd: number }>("/writer-platform/metrics");
}

export async function runV2WriterPlatform(projectId?: string, taskId?: string) {
  if (projectId) {
    return request<{ ok: boolean; session: unknown; execution: unknown }>(`/${projectId}/writer-platform/run`, {
      method: "POST",
      body: JSON.stringify({ taskId }),
    });
  }
  return request<{ ok: boolean; stub: boolean }>("/writer-platform/run", {
    method: "POST",
    body: JSON.stringify({ projectId: "platform-stub", taskId }),
  });
}

export interface RuntimeOverviewData {
  phase: "2F";
  status: string;
  providerCount: number;
  modelCount: number;
  capabilityCount: number;
  llmCallsEnabled: false;
  textGenerationEnabled: false;
  health: { ok: boolean; providers: Array<{ providerId: string; status: string }> };
  capabilityMatrix: Array<{ capability: string; label: string; models: string[] }>;
  validation: { ok: boolean };
}

export async function getV2Runtime() {
  return request<RuntimeOverviewData>("/runtime");
}

export async function getV2RuntimeProviders() {
  return request<{ providers: Array<{ id: string; label: string; configuration: { priority: number } }> }>(
    "/runtime/providers"
  );
}

export async function getV2RuntimeModels() {
  return request<{
    models: Array<{
      id: string;
      modelName: string;
      providerId: string;
      maxContext: number;
      capabilities: string[];
    }>;
    count: number;
  }>("/runtime/models");
}

export async function getV2RuntimeHealth() {
  return request<{ ok: boolean; providers: unknown[] }>("/runtime/health");
}

export async function getV2RuntimeMetrics() {
  return request<{
    totalRequests: number;
    successfulRequests: number;
    failedRequests: number;
    fallbackCount: number;
    avgLatencyMs: number;
    totalCostUsd: number;
    totalTokens: number;
  }>("/runtime/metrics");
}

export async function runV2RuntimeTest(modelId?: string) {
  return request<{ ok: boolean; message: string; response: { latencyMs: number } }>("/runtime/test", {
    method: "POST",
    body: JSON.stringify({ modelId }),
  });
}

export interface WriterMvpOutputDto {
  generatedText: string;
  sectionId: string;
  citationsUsed: string[];
  claimsCovered: string[];
  tokenUsage: { input: number; output: number; total: number };
  elapsedTime: number;
  model: string;
  qualityStub: number;
  artifactId: string;
  taskId: string;
  wordCount: number;
  sectionTitle: string;
  chapterNum: number;
}

export interface WriterMvpResultResponse {
  status: string;
  result: { output: WriterMvpOutputDto; orchestrator: { ok: boolean; artifactId: string } } | null;
  metrics: {
    runs: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    avgElapsedMs: number;
    lastSectionId: string | null;
  };
  preview: {
    ready: boolean;
    sectionTitle?: string;
    chapterNum?: number;
    writingPackageId?: string;
    expectedLengthWords?: number;
    error?: string;
  };
  error: string | null;
}

export async function getV2WriterResult(id: string) {
  return request<WriterMvpResultResponse>(`/${id}/writer/result`);
}

export async function getV2WriterMetrics(id: string) {
  return request<WriterMvpResultResponse["metrics"]>(`/${id}/writer/metrics`);
}

export async function runV2Writer(id: string, body?: { taskId?: string; sectionId?: string }) {
  return request<{ ok: boolean; output: WriterMvpOutputDto }>(`/${id}/writer/run`, {
    method: "POST",
    body: JSON.stringify(body ?? {}),
  });
}

export interface WriterQualityOverview {
  phase: string;
  datasetSize: number;
  directions: string[];
  dimensions: string[];
  metrics: { totalRuns: number; lastAvgOverall: number | null; datasetSize: number };
  lastRun: {
    avgOverall: number;
    casesPassed: number;
    casesTotal: number;
    bestSections: Array<{ topic: string; scores: { overall: number }; wordCount: number }>;
    worstSections: Array<{ topic: string; scores: { overall: number }; wordCount: number }>;
    sections: Array<{ direction: string; scores: { overall: number } }>;
  } | null;
}

export interface WriterQualityReport {
  generatedAt: string;
  lastBenchmark: WriterQualityOverview["lastRun"] & {
    sections: Array<{ direction: string; topic: string; scores: { overall: number }; wordCount: number }>;
    bestSections: WriterQualityOverview["lastRun"] extends infer R ? (R extends { bestSections: infer B } ? B : never) : never;
    worstSections: WriterQualityOverview["lastRun"] extends infer R ? (R extends { worstSections: infer W } ? W : never) : never;
  } | null;
  regressionHistory: Array<{
    runId: string;
    at: string;
    avgOverall: number;
    casesPassed: number;
    casesTotal: number;
    deltaFromPrevious: number | null;
  }>;
  metrics: WriterQualityOverview["metrics"];
  promptRegressionOk: boolean;
}

export async function getV2WriterQuality() {
  return request<WriterQualityOverview>("/writer-quality");
}

export async function getV2WriterQualityReport() {
  return request<WriterQualityReport>("/writer-quality/report");
}

export async function getV2WriterQualityBenchmarks() {
  return request<{ count: number; dataset: unknown[] }>("/writer-quality/benchmarks");
}

export async function runV2WriterQualityBenchmark(limit?: number) {
  return request<{ ok: boolean; avgOverall: number; casesPassed: number; casesTotal: number }>("/writer-quality/run", {
    method: "POST",
    body: JSON.stringify(limit ? { limit } : {}),
  });
}

export function apiError(e: unknown): string {
  return e instanceof Error ? e.message : "Неизвестная ошибка";
}

export interface PipelineStageRecord {
  id: string;
  label: string;
  status: string;
  progress: number;
  elapsedMs: number;
  costUsd: number;
  error: string | null;
}

export interface PipelineProgressData {
  ok: boolean;
  projectId: string;
  pipeline: {
    runId: string;
    topic: string;
    status: string;
    overallProgress: number;
    error: string | null;
    stages: PipelineStageRecord[];
    metrics: {
      totalElapsedMs: number;
      totalCostUsd: number;
      sectionsWritten: number;
      referencesCount: number;
      totalWords: number;
      avgWordsPerSection: number;
      docxSizeBytes: number;
    };
  };
}

export async function runV2Pipeline(body: {
  topic: string;
  targetPages?: number;
  domain?: string;
  resumeProjectId?: string;
}) {
  return request<{ ok: boolean; projectId: string; status?: string; progressUrl?: string }>("/run", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function getV2PipelineProgress(projectId: string) {
  return request<PipelineProgressData>(`/${projectId}/progress`);
}

export async function getV2PipelineDocument(projectId: string) {
  return request<{
    ok: boolean;
    downloadUrl: string | null;
    document: { title: string; metadata: { docxSizeBytes: number; referenceCount: number; totalWords: number } } | null;
    metrics: PipelineProgressData["pipeline"]["metrics"] | null;
  }>(`/${projectId}/document`);
}

export interface ProductionValidationOverview {
  phase: string;
  productionReady: boolean;
  readinessScore: number;
  scenarios: string[];
  lastRun: {
    runId: string;
    durationMs: number;
    productionReady: boolean;
    readinessScore: number;
    scenarios: Array<{
      scenarioId: string;
      label: string;
      topicCount: number;
      costUsd: number;
      durationMs: number;
      successRate: number;
      qualityScore: number;
      resources: { memoryMb: { peak: number }; cpuPercent: { peak: number } };
    }>;
    validators: Array<{ id: string; name: string; status: string; message: string }>;
  } | null;
}

export interface ProductionValidationDashboards {
  regression: { history: Array<{ runId: string; at: string; readinessScore: number; avgQuality: number }> };
  cost: { totalCostUsd: number; byScenario: Array<{ scenarioId: string; costUsd: number; costPerTopic: number }> };
  latency: { byScenario: Array<{ scenarioId: string; msPerTopic: number }>; stressP95Ms: number | null };
  quality: { avgQualityScore: number; byScenario: Array<{ scenarioId: string; qualityScore: number; successRate: number }> };
}

export async function getV2ProductionValidation() {
  return request<ProductionValidationOverview>("/validation");
}

export async function getV2ProductionValidationAudit() {
  return request<Record<string, unknown>>("/validation/audit");
}

export async function getV2ProductionValidationDashboards() {
  const [regression, cost, latency, quality] = await Promise.all([
    request<ProductionValidationDashboards["regression"]>("/validation/dashboards/regression"),
    request<ProductionValidationDashboards["cost"]>("/validation/dashboards/cost"),
    request<ProductionValidationDashboards["latency"]>("/validation/dashboards/latency"),
    request<ProductionValidationDashboards["quality"]>("/validation/dashboards/quality"),
  ]);
  return { regression, cost, latency, quality };
}

export async function runV2ProductionValidation(options?: { quick?: boolean; validatorsOnly?: boolean }) {
  return request<{ ok: boolean; runId: string; productionReady: boolean; readinessScore: number }>("/validation/run", {
    method: "POST",
    body: JSON.stringify(options ?? {}),
  });
}

export interface ContinuousLearningOverview {
  phase: string;
  recordsTotal: number;
  knowledgeBaseSize: number;
  activeExperiments: number;
  avgQuality: number | null;
  avgCostUsd: number;
  lastRecordedAt: string | null;
}

export interface ContinuousLearningDashboards {
  regression: {
    qualityTrend: Array<{ date: string; value: number; count: number }>;
    costTrend: Array<{ date: string; value: number; count: number }>;
    regressionDeltaQuality: number | null;
    regressionDeltaCost: number | null;
    recordsTotal: number;
  };
  promptRanking: Array<{ id: string; label: string; score: number; samples: number }>;
  modelRanking: Array<{ id: string; label: string; score: number; samples: number; avgCostUsd: number }>;
  sourceRanking: Array<{ id: string; label: string; score: number; samples: number }>;
  topicStatistics: Array<{ topic: string; generations: number; avgCostUsd: number; avgQuality: number | null }>;
  qualityTrend: Array<{ date: string; value: number; count: number }>;
  costTrend: Array<{ date: string; value: number; count: number }>;
}

export async function getV2ContinuousLearning() {
  return request<ContinuousLearningOverview>("/continuous-learning");
}

export async function getV2ContinuousLearningDashboards() {
  return request<ContinuousLearningDashboards>("/continuous-learning/dashboards");
}

export async function getV2KnowledgeBase() {
  return request<{ count: number; entries: Array<{ rank: number; record: { projectId: string; topic: string; compositeScore: number } }> }>(
    "/continuous-learning/knowledge-base"
  );
}

export async function submitV2GenerationFeedback(projectId: string, rating: number, comment?: string) {
  return request<{ ok: boolean }>(`/continuous-learning/${projectId}/feedback`, {
    method: "POST",
    body: JSON.stringify({ rating, comment }),
  });
}

export interface OptimizationOverview {
  phase: string;
  activeConfigVersion: number;
  pendingCandidates: number;
  totalHistory: number;
  lastSimulationAt: string | null;
}

export interface OptimizationCandidate {
  id: string;
  status: string;
  createdAt: string;
  reviewedAt: string | null;
  decision: {
    dimension: string;
    action: string;
    patch: { from: unknown; to: unknown; rationale: string };
    confidence: number;
  };
  simulation: {
    goldenCases: number;
    baselineQuality: number;
    simulatedQuality: number;
    qualityDelta: number;
    costDeltaPercent: number;
    passed: boolean;
  };
}

export interface OptimizationDashboard {
  phase: string;
  activeConfigVersion: number;
  candidatesPending: number;
  candidatesApproved: number;
  simulationsTotal: number;
  lastCycleAt: string | null;
  recentHistory: Array<{ id: string; at: string; action: string; summary: string }>;
  analysis: {
    insights: string[];
    promptRanking: Array<{ label: string; score: number; samples: number }>;
    modelRanking: Array<{ label: string; score: number; avgCostUsd: number }>;
  } | null;
}

export async function getV2OptimizationOverview() {
  return request<OptimizationOverview>("/optimization");
}

export async function getV2OptimizationDashboard() {
  return request<OptimizationDashboard>("/optimization/dashboard");
}

export async function getV2OptimizationCandidates() {
  return request<{ candidates: OptimizationCandidate[] }>("/optimization/candidates");
}

export async function getV2OptimizationHistory(limit = 50) {
  return request<{ history: Array<{ id: string; at: string; action: string; summary: string; version?: number }> }>(
    `/optimization/history?limit=${limit}`
  );
}

export async function getV2OptimizationConfigVersions() {
  return request<{ active: { version: number; snapshot: Record<string, unknown> } | null; versions: Array<{ version: number; status: string }> }>(
    "/optimization/config-versions"
  );
}

export async function runV2OptimizationCycle(options?: { skipBenchmarkRun?: boolean; dryRun?: boolean }) {
  return request<{ ok: boolean; report: { decisions: unknown[]; simulations: unknown[]; candidates: unknown[] } }>(
    "/optimization/run-cycle",
    { method: "POST", body: JSON.stringify(options ?? {}) }
  );
}

export async function approveV2OptimizationCandidate(id: string, note?: string) {
  return request<{ ok: boolean }>(`/optimization/candidates/${id}/approve`, {
    method: "POST",
    body: JSON.stringify({ approvedBy: "admin", note }),
  });
}

export async function rejectV2OptimizationCandidate(id: string, note?: string) {
  return request<{ ok: boolean }>(`/optimization/candidates/${id}/reject`, {
    method: "POST",
    body: JSON.stringify({ rejectedBy: "admin", note }),
  });
}

export async function rollbackV2Optimization(targetVersion?: number) {
  return request<{ ok: boolean; message: string; fromVersion: number; toVersion: number }>("/optimization/rollback", {
    method: "POST",
    body: JSON.stringify({ targetVersion }),
  });
}
