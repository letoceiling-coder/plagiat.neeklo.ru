ALTER TABLE "generation_v2_sources" ADD COLUMN IF NOT EXISTS "userExcluded" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "generation_v2_sources" ADD COLUMN IF NOT EXISTS "userPinned" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "generation_v2_sources" ADD COLUMN IF NOT EXISTS "userMandatory" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "generation_v2_sources" ADD COLUMN IF NOT EXISTS "verifiedAt" TIMESTAMP(3);
