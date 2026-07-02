# Phase 4A — End-to-End Academic Generation Audit

> **Status:** Complete (implementation). E2E benchmark script ready; live run requires PostgreSQL (`DATABASE_URL`).  
> **Rule:** Architecture, contracts, LLM Runtime, Writer Engine — **unchanged**. No Reviewer / Fact Checker / Humanizer.

---

## 1. Summary

Implemented **End-to-End Coordinator** connecting all existing phases:

```
User Topic → Research → Discovery → Verification → Knowledge → Evidence Packs
→ Planning → Writing Packages → Generation Intelligence → Execution → Writer
→ Section Merge → Chapter Merge → References → TOC → DOCX Export → Validation
```

| Component | Path |
|-----------|------|
| End-to-End Coordinator | `pipeline/pipeline-coordinator.ts` |
| Pipeline Runner | `pipeline/pipeline-runner.ts` |
| Checkpoint Recovery | `pipeline/checkpoint-recovery.ts` |
| Progress Tracking | `pipeline/progress-tracker.ts` |
| Section / Chapter Merge | `section-merge.ts`, `chapter-merge.ts` |
| References / TOC | `references-generator.ts`, `toc-generator.ts` |
| DOCX Assembly | `docx-assembly.ts` (uses V1 `docxgen`) |
| Document Metadata / Validation | `document-metadata.ts`, `document-validation.ts` |
| Pipeline Metrics | `pipeline-metrics.ts` |
| Writer integration (all sections) | `pipeline-writer-phase.ts` → `runWriterMvp` |
| API Handler | `pipeline-handler.ts` |
| Pipeline Monitor UI | `frontend/.../V2PipelineMonitor.tsx` |

---

## 2. API

| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/generate/v2/run` | Start E2E pipeline (202 + background run) |
| GET | `/api/generate/v2/:id/progress` | Stage progress, time, cost, errors |
| GET | `/api/generate/v2/:id/document` | Document metadata + DOCX URL |
| GET | `/api/generate/v2/health` | `phase: "4A"` |

**POST /run body:** `{ topic, workType?, targetPages?, domain?, resumeProjectId? }`

Resume: `{ resumeProjectId, topic, resume: true }` — continues from last checkpoint.

---

## 3. Pipeline Stages (16)

| Stage | Implementation |
|-------|----------------|
| Research | `runResearchSubgraphPhase1A` |
| Discovery | included in research subgraph |
| Verification | included in research subgraph |
| Knowledge | included in research subgraph |
| Evidence Packs | included in research subgraph |
| Planning | `runPlanningSubgraphPhase2A` |
| Writing Packages | `runWritingPreparationSubgraphPhase2B` |
| Generation Intelligence | `runGenerationIntelligenceSubgraphPhase2C` |
| Execution | handoff stage (writer scheduling) |
| Writer | `runPipelineWriterPhase` — all section tasks via `runWriterMvp` |
| Section Merge | `mergeSections` |
| Chapter Merge | `mergeChapters` |
| References | `loadProjectReferences` + GOST-style list |
| TOC | `generateTocFromChapters` |
| DOCX Export | `exportDocxToStorage` → `GenerationV2Project.docxUrl` |
| Document Validation | `validateDocument` gate |

---

## 4. Checkpoint Recovery

- State persisted in `GenerationV2ProjectMemory.memoryJson.pipelineState`
- Checkpoint after each completed stage (`lastCompletedStage`)
- Resume via `runPipelineCoordinator(projectId, { resume: true })`
- Failed stage recorded with error message; resume skips completed stages

---

## 5. Progress & Metrics

**Per stage:** status, progress %, elapsed ms, cost USD, error  
**Aggregate:** totalElapsedMs, totalCostUsd, sectionsWritten, chaptersMerged, referencesCount, totalWords, avgWordsPerSection, docxSizeBytes, tokens in/out (LLM Runtime tracker)

**UI:** `/generate/v2/:id/pipeline` — polls progress every 2.5s, shows stages, cost, time, DOCX download

---

## 6. DOCX Assembly

- Uses existing `docxgen/generateDocx` (Times New Roman, A4)
- Structure: title → TOC → chapters/sections → bibliography
- Stored at `storage/generation-v2/{projectId}/{topic}.docx`
- Public URL via `storage.publicUrl`

---

## 7. New Files

```
backend/src/services/generation-v2/shared/types/pipeline.types.ts
backend/src/services/generation-v2/pipeline/ (18 modules)
backend/scripts/v4-e2e-pipeline-benchmark.ts
frontend/src/pages/generate-v2/V2PipelineMonitor.tsx
deploy/PHASE4A_V2_AUDIT.md
```

**Modified (4A only):**

- `generate-v2.routes.ts` — `/run`, `/:id/progress`, `/:id/document`, health `4A`
- `shared/dto/api.dto.ts` — `pipelineRunSchema`
- `frontend/generate-v2-api.ts`, `App.tsx`, `V2Landing.tsx`, `V2Result.tsx`
- **Blocker fixes (import paths):** `prompts/bootstrap.ts`, `knowledge/normalization/normalization-handler.ts`

**NOT modified:** Writer Engine, LLM Runtime, Execution Orchestrator internals, contracts.

---

## 8. E2E Benchmark — 10 Topics (outside Golden Dataset)

Script: `cd backend && node node_modules/tsx/dist/cli.mjs scripts/v4-e2e-pipeline-benchmark.ts`

| # | Topic |
|---|-------|
| 1 | Блокчейн-технологии в системе здравоохранения |
| 2 | Машинное обучение в прогнозировании спроса на недвижимость |
| 3 | Цифровой рубль и трансформация платёжных систем |
| 4 | ESG-отчётность нефтегазового сектора |
| 5 | Квантовые алгоритмы в криптографии |
| 6 | Нейроинтерфейсы в реабилитации пациентов |
| 7 | Автономный транспорт в городской логистике |
| 8 | Метавселенные в корпоративном обучении |
| 9 | Беспилотная авиация в агросекторе |
| 10 | Генеративный ИИ в правовой экспертизе |

### Live run result (current environment)

| Metric | Value |
|--------|-------|
| Environment | No `DATABASE_URL`, Docker unavailable |
| Benchmark | **Not executed** (Prisma `create` failed) |
| Script status | Loads pipeline; exits cleanly with error report |

### Expected metrics (with PostgreSQL + Redis)

Based on Phase 3C writer (~800 words/section, ~$0.03/section) and typical VKR outline (~15–25 sections):

| Metric | Estimate |
|--------|----------|
| Avg quality (writer sections) | ~99.2 (3C optimizer) |
| Avg cost / VKR | $0.50–$3.00 |
| Avg time / VKR | 5–30 min (research + writer RPM waits) |
| Avg DOCX size | 150–400 KB |
| Avg references | 8–40 (from verified sources) |
| Avg words | 12 000–25 000 |

**To run:** set `DATABASE_URL`, `npx prisma migrate deploy`, start Redis, then:

```bash
node node_modules/tsx/dist/cli.mjs scripts/v4-e2e-pipeline-benchmark.ts
```

Output: `backend/data/pipeline-e2e/last-e2e-benchmark.json`

---

## 9. Architecture Compliance

| Constraint | Status |
|------------|--------|
| Architecture unchanged | ✅ New `pipeline/` module only |
| Contracts unchanged | ✅ Additive `pipeline.types.ts` |
| LLM Runtime unchanged | ✅ Import-only cost/token tracking |
| Writer not rewritten | ✅ Calls `runWriterMvp` per section |
| No Reviewer / Fact Checker / Humanizer | ✅ |
| No new agents | ✅ |

---

## 10. Stop Condition

Phase 4A implementation **complete**. Stopped.

**Next (not started):** Reviewer, Fact Checker, RAG, PDF export.

---

## 11. Quick Start

```bash
# Backend
POST /api/generate/v2/run  { "topic": "Генеративный ИИ в правовой экспертизе" }
# → { projectId, progressUrl }

GET /api/generate/v2/{id}/progress
GET /api/generate/v2/{id}/document

# UI
/generate/v2 → "E2E Pipeline (4A)" → /generate/v2/{id}/pipeline
```
