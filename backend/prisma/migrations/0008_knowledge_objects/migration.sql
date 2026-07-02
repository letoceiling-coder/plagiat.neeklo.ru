CREATE TABLE IF NOT EXISTS "generation_v2_knowledge_objects" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "sourceId" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'ingested',
  "objectJson" JSONB NOT NULL,
  "metadata" JSONB,
  "ingestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "generation_v2_knowledge_objects_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "generation_v2_knowledge_objects_sourceId_key" ON "generation_v2_knowledge_objects"("sourceId");
CREATE INDEX IF NOT EXISTS "generation_v2_knowledge_objects_projectId_idx" ON "generation_v2_knowledge_objects"("projectId");

ALTER TABLE "generation_v2_knowledge_objects" ADD CONSTRAINT "generation_v2_knowledge_objects_projectId_fkey"
  FOREIGN KEY ("projectId") REFERENCES "generation_v2_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "generation_v2_knowledge_objects" ADD CONSTRAINT "generation_v2_knowledge_objects_sourceId_fkey"
  FOREIGN KEY ("sourceId") REFERENCES "generation_v2_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;
