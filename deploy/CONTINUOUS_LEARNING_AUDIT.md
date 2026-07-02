# Phase 5A — Continuous Learning Audit

> **Status:** Complete (additive module).  
> **Rule:** Writer Engine, Pipeline coordinator/handler/writer-engine — **unchanged**. Architecture/contracts unchanged.

---

## 1. Summary

After each VKR generation (E2E pipeline completion), the platform records learning metrics and builds a **Knowledge Base** of best runs. Includes prompt experiments, A/B testing, automatic rankings, topic statistics, quality/cost trends, and regression dashboard.

| Metric | Value |
|--------|-------|
| Phase | **5A** |
| Hook | Route-level `scheduleLearningRecord` after `runEndToEndPipeline` |
| Storage | Filesystem `data/continuous-learning/` + Prisma `GenerationV2QualityReport`, `GenerationV2StatisticsRun`, `GenerationV2Log` |

---

## 2. Recorded Fields (per generation)

| Field | Source |
|-------|--------|
| Prompt | `WRITER_VERSION_TAG`, agent `promptVersion`, A/B variant |
| Model | `WRITER_CLAUDE_MODEL`, OpenRouter model, `GenerationV2Metrics.modelId` |
| Cost | Pipeline `metrics.totalCostUsd` |
| Latency | Pipeline `metrics.totalElapsedMs` |
| Sources | `GenerationV2Source.count` |
| Claims | `GenerationV2Claim.count` |
| Evidence | `GenerationV2EvidencePack.count` |
| Quality Score | Pipeline `metrics.qualityScore` |
| Antiplagiat Score | `GenerationV2Project.scoreAp` |
| User Feedback | `POST /continuous-learning/:id/feedback` |

**Composite score** (for Knowledge Base ranking): weighted quality + AP − cost/latency penalties.

---

## 3. Module Structure

| Component | Path |
|-----------|------|
| Generation Recorder | `continuous-learning/generation-recorder.ts` |
| Pipeline Hook (wrapper) | `continuous-learning/pipeline-hook.ts` |
| Learning Store | `continuous-learning/learning-store.ts` |
| Knowledge Base | `continuous-learning/knowledge-base.ts` |
| Prompt Experiments | `continuous-learning/prompt-experiments.ts` |
| A/B Testing | `continuous-learning/ab-testing.ts` |
| Rankings | `continuous-learning/rankings/ranking-service.ts` |
| Topic / Trends | `continuous-learning/statistics/trends-service.ts` |
| Regression Dashboard | `continuous-learning/dashboards/regression-dashboard.ts` |
| API Handler | `continuous-learning/continuous-learning-handler.ts` |
| UI | `frontend/.../V2ContinuousLearning.tsx` |
| Backfill CLI | `scripts/continuous-learning-backfill.ts` |

---

## 4. API

| Method | Route |
|--------|-------|
| GET | `/api/generate/v2/continuous-learning` |
| GET | `/api/generate/v2/continuous-learning/dashboards` |
| GET | `/api/generate/v2/continuous-learning/knowledge-base` |
| GET | `/api/generate/v2/continuous-learning/rankings/{prompts,models,sources}` |
| GET | `/api/generate/v2/continuous-learning/statistics/topics` |
| GET | `/api/generate/v2/continuous-learning/dashboards/regression` |
| GET | `/api/generate/v2/continuous-learning/experiments` |
| POST | `/api/generate/v2/continuous-learning/experiments` |
| POST | `/api/generate/v2/continuous-learning/:id/feedback` |
| GET | `/api/generate/v2/continuous-learning/:id/record` |
| POST | `/api/generate/v2/continuous-learning/:id/backfill` |
| POST | `/api/generate/v2/continuous-learning/:id/experiments/:experimentId/assign` |

**Health:** `phase: "5A"`

**UI:** `/generate/v2/continuous-learning`

---

## 5. Features

| Feature | Implementation |
|---------|----------------|
| Knowledge Base | Top-N by composite score ≥ 75 |
| Prompt Experiments | CRUD in `experiments.json`, win tracking |
| A/B Testing | Random A/B assign per project + outcome recording |
| Automatic Prompt Ranking | Experiment wins + record aggregation |
| Model Ranking | By `writerModel` composite avg |
| Source Ranking | By sources bucket composite avg |
| Topic Statistics | Group by topic |
| Quality Trends | Daily avg quality/composite |
| Cost Trends | Daily avg cost |
| Regression Dashboard | Delta vs previous day |

---

## 6. Integration Points (no Pipeline/Writer edits)

1. **`generate-v2.routes.ts`** — `scheduleLearningRecord` on background pipeline `.then()`; resume uses `runEndToEndPipelineWithLearning`
2. **`v4-e2e-pipeline-benchmark.ts`** — records after each completed E2E run
3. **Existing Prisma models** — `GenerationV2QualityReport`, `GenerationV2StatisticsRun`, `GenerationV2Log`

---

## 7. CLI

```bash
cd backend
node node_modules/tsx/dist/cli.mjs scripts/continuous-learning-backfill.ts --limit=50
```

---

*End of Phase 5A audit.*
