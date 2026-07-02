ALTER TABLE "generation_v2_entities" ADD COLUMN IF NOT EXISTS "canonicalId" TEXT;
ALTER TABLE "generation_v2_entities" ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'active';

ALTER TABLE "generation_v2_claims" ADD COLUMN IF NOT EXISTS "canonicalId" TEXT;
ALTER TABLE "generation_v2_claims" ALTER COLUMN "status" SET DEFAULT 'active';

ALTER TABLE "generation_v2_concepts" ADD COLUMN IF NOT EXISTS "normalizedLabel" TEXT;
ALTER TABLE "generation_v2_concepts" ADD COLUMN IF NOT EXISTS "canonicalId" TEXT;

CREATE TABLE IF NOT EXISTS "generation_v2_knowledge_graphs" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "version" TEXT NOT NULL DEFAULT '1.0.0',
  "graphJson" JSONB NOT NULL,
  "metricsJson" JSONB,
  "validationJson" JSONB,
  "normalizedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "generation_v2_knowledge_graphs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "generation_v2_knowledge_graphs_projectId_key" ON "generation_v2_knowledge_graphs"("projectId");

ALTER TABLE "generation_v2_knowledge_graphs" ADD CONSTRAINT "generation_v2_knowledge_graphs_projectId_fkey"
  FOREIGN KEY ("projectId") REFERENCES "generation_v2_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
