-- CreateEnum
CREATE TYPE "GenerationStatus" AS ENUM ('draft', 'researching', 'plan_ready', 'confirmed', 'writing', 'fact_check', 'exporting', 'ap_check', 'done', 'error');

-- CreateEnum
CREATE TYPE "SourceVerification" AS ENUM ('pending', 'verified', 'rejected');

-- CreateTable
CREATE TABLE "generation_projects" (
    "id" TEXT NOT NULL,
    "sessionToken" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "workType" TEXT NOT NULL DEFAULT 'vkr',
    "targetPages" INTEGER NOT NULL DEFAULT 65,
    "domain" TEXT,
    "status" "GenerationStatus" NOT NULL DEFAULT 'draft',
    "progress" INTEGER NOT NULL DEFAULT 0,
    "outlineJson" JSONB,
    "outlineVersion" INTEGER NOT NULL DEFAULT 1,
    "metadata" JSONB,
    "previewHtml" TEXT,
    "docxUrl" TEXT,
    "pdfUrl" TEXT,
    "scoreAp" DOUBLE PRECISION,
    "errorText" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "generation_projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_sources" (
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
    "verification" "SourceVerification" NOT NULL DEFAULT 'pending',
    "parsedExcerpt" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "generation_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_sections" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "chapterNum" INTEGER,
    "sectionNum" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "title" TEXT NOT NULL,
    "targetWords" INTEGER NOT NULL DEFAULT 3500,
    "content" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "sourceIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "generation_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_figures" (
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

    CONSTRAINT "generation_figures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_logs" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "step" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "message" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "generation_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "generation_projects_sessionToken_key" ON "generation_projects"("sessionToken");

-- CreateIndex
CREATE INDEX "generation_projects_status_idx" ON "generation_projects"("status");

-- CreateIndex
CREATE INDEX "generation_projects_sessionToken_idx" ON "generation_projects"("sessionToken");

-- CreateIndex
CREATE INDEX "generation_projects_createdAt_idx" ON "generation_projects"("createdAt");

-- CreateIndex
CREATE INDEX "generation_sources_projectId_idx" ON "generation_sources"("projectId");

-- CreateIndex
CREATE INDEX "generation_sources_verification_idx" ON "generation_sources"("verification");

-- CreateIndex
CREATE INDEX "generation_sections_projectId_idx" ON "generation_sections"("projectId");

-- CreateIndex
CREATE INDEX "generation_figures_projectId_idx" ON "generation_figures"("projectId");

-- CreateIndex
CREATE INDEX "generation_logs_projectId_idx" ON "generation_logs"("projectId");

-- AddForeignKey
ALTER TABLE "generation_sources" ADD CONSTRAINT "generation_sources_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "generation_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_sections" ADD CONSTRAINT "generation_sections_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "generation_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_figures" ADD CONSTRAINT "generation_figures_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "generation_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generation_logs" ADD CONSTRAINT "generation_logs_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "generation_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
