-- CreateEnum
CREATE TYPE "GenerationV2Status" AS ENUM ('draft', 'researching', 'research_failed', 'plan_ready', 'planning', 'awaiting_approval', 'confirmed', 'writing', 'fact_checking', 'editing', 'terminology', 'consistency', 'experiment', 'statistics', 'figures', 'quality_gate', 'quality_failed', 'ap_check', 'exporting', 'done', 'error');

-- CreateTable
CREATE TABLE "generation_v2_projects" (
    "id" TEXT NOT NULL,
    "sessionToken" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "workType" TEXT NOT NULL DEFAULT 'vkr',
    "pipelineVersion" TEXT NOT NULL DEFAULT '2.0.0',
    "targetPages" INTEGER NOT NULL DEFAULT 65,
    "domain" TEXT,
    "status" "GenerationV2Status" NOT NULL DEFAULT 'draft',
    "progress" INTEGER NOT NULL DEFAULT 0,
    "metadata" JSONB,
    "previewHtml" TEXT,
    "docxUrl" TEXT,
    "pdfUrl" TEXT,
    "scoreAp" DOUBLE PRECISION,
    "errorText" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "generation_v2_projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_v2_research_cards" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "cardJson" JSONB,
    "ontologyJson" JSONB,
    "conceptGraphJson" JSONB,
    "searchGraphJson" JSONB,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "generation_v2_research_cards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_v2_workflow_instances" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "workflowId" TEXT NOT NULL DEFAULT 'vkr-generation-v2',
    "workflowVersion" TEXT NOT NULL DEFAULT '2.0.0',
    "currentState" "GenerationV2Status" NOT NULL DEFAULT 'draft',
    "stateJson" JSONB,
    "rollbackStack" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "generation_v2_workflow_instances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_v2_checkpoints" (
    "id" TEXT NOT NULL,
    "workflowInstanceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "blobJson" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "generation_v2_checkpoints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_v2_node_results" (
    "id" TEXT NOT NULL,
    "workflowInstanceId" TEXT NOT NULL,
    "nodeId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "outputJson" JSONB,
    "metricsJson" JSONB,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "generation_v2_node_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_v2_sources" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "authors" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "year" INTEGER,
    "publisher" TEXT,
    "url" TEXT,
    "externalId" TEXT,
    "verification" TEXT NOT NULL DEFAULT 'pending',
    "parsedExcerpt" TEXT,
    "verificationV2" JSONB,
    "scoresJson" JSONB,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "generation_v2_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_v2_chunks" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "chunkIndex" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "tokenCount" INTEGER NOT NULL DEFAULT 0,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "generation_v2_chunks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_v2_embeddings" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "targetKind" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "modelId" TEXT NOT NULL,
    "vectorJson" JSONB NOT NULL,
    "dimensions" INTEGER NOT NULL DEFAULT 1536,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "generation_v2_embeddings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_v2_claims" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "sectionId" TEXT,
    "sourceId" TEXT,
    "sourceChunkId" TEXT,
    "text" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "origin" TEXT NOT NULL,
    "polarity" TEXT NOT NULL DEFAULT 'supports',
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "citationJson" JSONB,
    "auditTrail" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "generation_v2_claims_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_v2_evidence" (
    "id" TEXT NOT NULL,
    "claimId" TEXT NOT NULL,
    "chunkId" TEXT,
    "sourceId" TEXT NOT NULL,
    "excerpt" TEXT NOT NULL,
    "matchScore" DOUBLE PRECISION NOT NULL,
    "matchMethod" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "generation_v2_evidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_v2_entities" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "aliases" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "externalIds" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "generation_v2_entities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_v2_concepts" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "domain" TEXT,
    "parentConceptId" TEXT,
    "depth" INTEGER NOT NULL DEFAULT 0,
    "fromOntology" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "generation_v2_concepts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_v2_relations" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "fromKind" TEXT NOT NULL,
    "fromId" TEXT NOT NULL,
    "toKind" TEXT NOT NULL,
    "toId" TEXT NOT NULL,
    "relType" TEXT NOT NULL,
    "weight" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "generation_v2_relations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_v2_chapter_plans" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "chapterNum" INTEGER NOT NULL,
    "planJson" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "outlineVersion" INTEGER NOT NULL DEFAULT 1,
    "memoryJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "generation_v2_chapter_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_v2_sections" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "chapterPlanId" TEXT,
    "kind" TEXT NOT NULL,
    "chapterNum" INTEGER,
    "sectionNum" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "title" TEXT NOT NULL,
    "targetWords" INTEGER NOT NULL DEFAULT 3500,
    "content" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "memorySnapshot" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "generation_v2_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_v2_figures" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "caption" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "sectionId" TEXT,
    "dataJson" JSONB,
    "imageKey" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "generation_v2_figures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_v2_project_memories" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "memoryJson" JSONB,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "generation_v2_project_memories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_v2_experiments" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "designJson" JSONB,
    "protocolJson" JSONB,
    "sampleSpecJson" JSONB,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "generation_v2_experiments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_v2_statistics_runs" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "inputJson" JSONB,
    "resultsJson" JSONB,
    "tablesJson" JSONB,
    "chartsJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "generation_v2_statistics_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_v2_quality_reports" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "passed" BOOLEAN NOT NULL DEFAULT false,
    "ruleVersion" TEXT NOT NULL DEFAULT '2.0.0',
    "reportJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "generation_v2_quality_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_v2_events" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "payload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "generation_v2_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_v2_metrics" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "nodeId" TEXT,
    "agentId" TEXT,
    "modelId" TEXT,
    "promptVersion" TEXT,
    "tokensIn" INTEGER NOT NULL DEFAULT 0,
    "tokensOut" INTEGER NOT NULL DEFAULT 0,
    "latencyMs" INTEGER NOT NULL DEFAULT 0,
    "retries" INTEGER NOT NULL DEFAULT 0,
    "costUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "errorText" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "generation_v2_metrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_v2_logs" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "step" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "message" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "generation_v2_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "generation_v2_research_cards_projectId_key" ON "generation_v2_research_cards"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "generation_v2_workflow_instances_projectId_key" ON "generation_v2_workflow_instances"("projectId");

-- CreateIndex
CREATE INDEX "generation_v2_checkpoints_workflowInstanceId_idx" ON "generation_v2_checkpoints"("workflowInstanceId");

-- CreateIndex
CREATE INDEX "generation_v2_node_results_workflowInstanceId_nodeId_idx" ON "generation_v2_node_results"("workflowInstanceId", "nodeId");

-- CreateIndex
CREATE INDEX "generation_v2_projects_status_idx" ON "generation_v2_projects"("status");

-- CreateIndex
CREATE INDEX "generation_v2_projects_sessionToken_idx" ON "generation_v2_projects"("sessionToken");

-- CreateIndex
CREATE INDEX "generation_v2_projects_createdAt_idx" ON "generation_v2_projects"("createdAt");

-- CreateIndex
CREATE INDEX "generation_v2_sources_projectId_idx" ON "generation_v2_sources"("projectId");

-- CreateIndex
CREATE INDEX "generation_v2_chunks_projectId_idx" ON "generation_v2_chunks"("projectId");

-- CreateIndex
CREATE INDEX "generation_v2_chunks_sourceId_idx" ON "generation_v2_chunks"("sourceId");

-- CreateIndex
CREATE INDEX "generation_v2_embeddings_projectId_targetKind_targetId_idx" ON "generation_v2_embeddings"("projectId", "targetKind", "targetId");

-- CreateIndex
CREATE INDEX "generation_v2_claims_projectId_status_idx" ON "generation_v2_claims"("projectId", "status");

-- CreateIndex
CREATE INDEX "generation_v2_claims_sectionId_idx" ON "generation_v2_claims"("sectionId");

-- CreateIndex
CREATE INDEX "generation_v2_evidence_claimId_idx" ON "generation_v2_evidence"("claimId");

-- CreateIndex
CREATE INDEX "generation_v2_entities_projectId_idx" ON "generation_v2_entities"("projectId");

-- CreateIndex
CREATE INDEX "generation_v2_concepts_projectId_idx" ON "generation_v2_concepts"("projectId");

-- CreateIndex
CREATE INDEX "generation_v2_relations_projectId_idx" ON "generation_v2_relations"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "generation_v2_chapter_plans_projectId_chapterNum_key" ON "generation_v2_chapter_plans"("projectId", "chapterNum");

-- CreateIndex
CREATE INDEX "generation_v2_sections_projectId_idx" ON "generation_v2_sections"("projectId");

-- CreateIndex
CREATE INDEX "generation_v2_figures_projectId_idx" ON "generation_v2_figures"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "generation_v2_project_memories_projectId_key" ON "generation_v2_project_memories"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "generation_v2_experiments_projectId_key" ON "generation_v2_experiments"("projectId");

-- CreateIndex
CREATE INDEX "generation_v2_statistics_runs_projectId_idx" ON "generation_v2_statistics_runs"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "generation_v2_quality_reports_projectId_key" ON "generation_v2_quality_reports"("projectId");

-- CreateIndex
CREATE INDEX "generation_v2_events_projectId_createdAt_idx" ON "generation_v2_events"("projectId", "createdAt");

-- CreateIndex
CREATE INDEX "generation_v2_metrics_projectId_idx" ON "generation_v2_metrics"("projectId");

-- CreateIndex
CREATE INDEX "generation_v2_logs_projectId_idx" ON "generation_v2_logs"("projectId");

-- AddForeignKey
ALTER TABLE "generation_v2_research_cards" ADD CONSTRAINT "generation_v2_research_cards_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "generation_v2_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_workflow_instances" ADD CONSTRAINT "generation_v2_workflow_instances_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "generation_v2_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_checkpoints" ADD CONSTRAINT "generation_v2_checkpoints_workflowInstanceId_fkey" FOREIGN KEY ("workflowInstanceId") REFERENCES "generation_v2_workflow_instances"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_node_results" ADD CONSTRAINT "generation_v2_node_results_workflowInstanceId_fkey" FOREIGN KEY ("workflowInstanceId") REFERENCES "generation_v2_workflow_instances"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_sources" ADD CONSTRAINT "generation_v2_sources_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "generation_v2_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_chunks" ADD CONSTRAINT "generation_v2_chunks_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "generation_v2_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_claims" ADD CONSTRAINT "generation_v2_claims_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "generation_v2_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_claims" ADD CONSTRAINT "generation_v2_claims_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "generation_v2_sections"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_claims" ADD CONSTRAINT "generation_v2_claims_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "generation_v2_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_evidence" ADD CONSTRAINT "generation_v2_evidence_claimId_fkey" FOREIGN KEY ("claimId") REFERENCES "generation_v2_claims"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_evidence" ADD CONSTRAINT "generation_v2_evidence_chunkId_fkey" FOREIGN KEY ("chunkId") REFERENCES "generation_v2_chunks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_evidence" ADD CONSTRAINT "generation_v2_evidence_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "generation_v2_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_entities" ADD CONSTRAINT "generation_v2_entities_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "generation_v2_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_concepts" ADD CONSTRAINT "generation_v2_concepts_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "generation_v2_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_relations" ADD CONSTRAINT "generation_v2_relations_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "generation_v2_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_chapter_plans" ADD CONSTRAINT "generation_v2_chapter_plans_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "generation_v2_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_sections" ADD CONSTRAINT "generation_v2_sections_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "generation_v2_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_sections" ADD CONSTRAINT "generation_v2_sections_chapterPlanId_fkey" FOREIGN KEY ("chapterPlanId") REFERENCES "generation_v2_chapter_plans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_figures" ADD CONSTRAINT "generation_v2_figures_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "generation_v2_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_project_memories" ADD CONSTRAINT "generation_v2_project_memories_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "generation_v2_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_experiments" ADD CONSTRAINT "generation_v2_experiments_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "generation_v2_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_statistics_runs" ADD CONSTRAINT "generation_v2_statistics_runs_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "generation_v2_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_quality_reports" ADD CONSTRAINT "generation_v2_quality_reports_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "generation_v2_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_events" ADD CONSTRAINT "generation_v2_events_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "generation_v2_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_metrics" ADD CONSTRAINT "generation_v2_metrics_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "generation_v2_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_v2_logs" ADD CONSTRAINT "generation_v2_logs_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "generation_v2_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
