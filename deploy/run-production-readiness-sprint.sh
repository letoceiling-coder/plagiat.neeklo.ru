#!/usr/bin/env bash
set -eu
cd /app

export DATABASE_URL="${DATABASE_URL:-postgresql://plagiat:5e878dccecbb30c2d790146bd9ae68c3@postgres:5432/plagiat?schema=public}"
export REDIS_URL="${REDIS_URL:-redis://redis:6379}"
export STORAGE_DIR="${STORAGE_DIR:-/app/storage}"
export AI_PROVIDER="${AI_PROVIDER:-real}"
export WRITER_ADAPTER_MODE="${WRITER_ADAPTER_MODE:-production}"

if [ -f /run/.env ]; then
  set -a
  . /run/.env
  set +a
fi

export GEN_MOCK_MODE=1

echo "=== Environment ==="
echo "DATABASE_URL=${DATABASE_URL}"
echo "REDIS_URL=${REDIS_URL}"
echo "AI_PROVIDER=${AI_PROVIDER}"
echo "GEN_MOCK_MODE=${GEN_MOCK_MODE}"
echo "OPENROUTER_API_KEY=${OPENROUTER_API_KEY:+set}"

echo "=== npm install ==="
npm install --no-audit --no-fund --ignore-scripts
npx prisma generate

echo "=== Prisma migrate ==="
npx prisma migrate deploy

echo "=== Production Validation infrastructure ==="
node node_modules/tsx/dist/cli.mjs scripts/v4b-production-validation-suite.ts --validators-only

echo "=== E2E Pipeline x10 ==="
node node_modules/tsx/dist/cli.mjs scripts/v4-e2e-pipeline-benchmark.ts --limit=10

echo "=== Done ==="
