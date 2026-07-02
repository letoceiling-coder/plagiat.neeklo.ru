CREATE TABLE IF NOT EXISTS "generation_v2_evidence_packs" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "packType" TEXT NOT NULL,
  "packKey" TEXT NOT NULL,
  "topic" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "packJson" JSONB NOT NULL,
  "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "coverage" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "rankedScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "citationsJson" JSONB,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "generation_v2_evidence_packs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "generation_v2_evidence_packs_projectId_packType_packKey_key"
  ON "generation_v2_evidence_packs"("projectId", "packType", "packKey");
CREATE INDEX IF NOT EXISTS "generation_v2_evidence_packs_projectId_packType_idx"
  ON "generation_v2_evidence_packs"("projectId", "packType");

ALTER TABLE "generation_v2_evidence_packs" ADD CONSTRAINT "generation_v2_evidence_packs_projectId_fkey"
  FOREIGN KEY ("projectId") REFERENCES "generation_v2_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
