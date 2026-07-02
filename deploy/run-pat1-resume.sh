#!/usr/bin/env bash
set -eu
PROJECT_ID="${1:-4096ec20-f438-4cf2-bcf8-8aabd45040ee}"
OUT=/opt/plagiat/backend/data/pipeline-e2e/acceptance-test-1
mkdir -p "$OUT"

docker run --rm --network plagiat_default \
  -v /opt/plagiat/backend:/app \
  -v /opt/plagiat/.env:/run/.env:ro \
  -v plagiat_storage:/app/storage \
  -e DATABASE_URL='postgresql://plagiat:5e878dccecbb30c2d790146bd9ae68c3@postgres:5432/plagiat?schema=public' \
  -e REDIS_URL=redis://redis:6379 \
  -e STORAGE_DIR=/app/storage \
  -e AI_PROVIDER=real \
  -e GEN_MOCK_MODE=0 \
  -e WRITER_CLAUDE_MODEL=deepseek/deepseek-chat \
  -e WRITER_CLAUDE_TIMEOUT_MS=180000 \
  -e LLM_DEFAULT_TIMEOUT_MS=180000 \
  -e WRITER_COST_CAP_USD=15 \
  -e PAT1_PROJECT_ID="$PROJECT_ID" \
  -e PAT1_OUT="$OUT" \
  -w /app \
  node:22-bookworm \
  bash -lc '
    set -a
    [ -f /run/.env ] && . /run/.env
    set +a
    export GEN_MOCK_MODE=0
    export WRITER_CLAUDE_MODEL=deepseek/deepseek-chat
    export WRITER_CLAUDE_TIMEOUT_MS=180000
    export LLM_DEFAULT_TIMEOUT_MS=180000
    node node_modules/tsx/dist/cli.mjs pat1-resume.ts
  ' 2>&1 | tee "$OUT/resume.log"
