# Phase 0 — V2 Infrastructure Scaffold Audit

> **Status:** Complete. Phase 1 NOT started.  
> **Date:** 2026-07-01  
> **Rule:** V1 untouched; V2 additive only.

---

## 1. Summary of Changes

| Area | Action | V1 impact |
|------|--------|-----------|
| `backend/prisma/schema.prisma` | Appended `GenerationV2*` models + enum | None — V1 models unchanged |
| `backend/prisma/migrations/0005_generation_v2_scaffold/` | New migration SQL | Additive tables only |
| `backend/src/index.ts` | Mount `/api/generate/v2`, start v2 worker | Additive lines only |
| `backend/src/worker.ts` | Start v2 worker | Additive lines only |
| `backend/src/config/env.ts` | `genV2WorkerConcurrency` | Additive only |
| `frontend/src/App.tsx` | Routes `/generate/v2/*` | V1 `/generate` routes unchanged |
| `backend/src/services/generation-v2/**` | New scaffold | New directory |
| `backend/src/routes/generate-v2.routes.ts` | New API | New file |
| `backend/src/queue/generation-v2-*.ts` | New queue/worker | New files |

**NOT modified:** `/generate`, `/api/generate`, `services/generation/*`, `generation-queue.ts`, `generation-worker.ts`, `generate.routes.ts`, `frontend/src/pages/generate/*`, `PublicLayout.tsx`.

---

## 2. New File Tree (code only)

```
backend/
├── prisma/migrations/0005_generation_v2_scaffold/migration.sql
├── src/
│   ├── routes/generate-v2.routes.ts
│   ├── queue/
│   │   ├── generation-v2-queue.ts
│   │   └── generation-v2-worker.ts
│   └── services/generation-v2/
│       ├── index.ts
│       ├── adapters/
│       │   ├── index.ts
│       │   ├── llm.adapter.ts
│       │   └── storage.adapter.ts
│       ├── orchestrator/
│       │   ├── index.ts
│       │   └── orchestrator-service.interface.ts
│       ├── workflow/
│       │   ├── index.ts
│       │   ├── workflow-instance.ts
│       │   ├── workflow-node.ts
│       │   ├── workflow-state.ts
│       │   ├── workflow-executor.ts
│       │   ├── workflow-registry.ts
│       │   ├── workflow-checkpoint.ts
│       │   ├── workflow-resume.ts
│       │   ├── workflow-retry.ts
│       │   ├── workflow-rollback.ts
│       │   └── workflow-events.ts
│       ├── registry/
│       │   ├── index.ts
│       │   ├── agent-registry.ts
│       │   ├── node-registry.ts
│       │   └── prompt-registry.ts
│       ├── models/model-router.ts
│       ├── events/
│       │   ├── index.ts
│       │   ├── event-bus.ts
│       │   └── event-types.ts
│       ├── prompts/index.ts
│       ├── memory/memory-service.interface.ts
│       ├── knowledge/knowledge-service.interface.ts
│       ├── planner/planner-service.interface.ts
│       ├── retrieval/retrieval-service.interface.ts
│       ├── writer/writer-service.interface.ts
│       ├── fact/fact-service.interface.ts
│       ├── terminology/terminology-service.interface.ts
│       ├── quality/quality-service.interface.ts
│       ├── experiment/experiment-service.interface.ts
│       ├── statistics/statistics-service.interface.ts
│       ├── export/export-service.interface.ts
│       ├── docx/docx-service.interface.ts
│       └── shared/
│           ├── constants.ts
│           ├── types/
│           ├── dto/api.dto.ts
│           ├── repositories/
│           ├── validation/
│           ├── schemas/
│           ├── logging/
│           └── metrics/

frontend/
├── src/lib/generate-v2-api.ts
└── src/pages/generate-v2/
    ├── V2Landing.tsx
    ├── V2Research.tsx
    ├── V2Plan.tsx
    ├── V2Generation.tsx
    └── V2Result.tsx
```

(+ 20 existing Architecture Freeze markdown docs in `generation-v2/`)

---

## 3. Prisma V2 Models

```
GenerationV2Status (enum)
├── GenerationV2Project
├── GenerationV2ResearchCard
├── GenerationV2WorkflowInstance
│   ├── GenerationV2Checkpoint
│   └── GenerationV2NodeResult
├── GenerationV2Source
│   └── GenerationV2Chunk
│       └── GenerationV2Embedding (standalone index)
├── GenerationV2Claim
│   └── GenerationV2Evidence
├── GenerationV2Entity
├── GenerationV2Concept
├── GenerationV2Relation
├── GenerationV2ChapterPlan
│   └── GenerationV2Section
├── GenerationV2Figure
├── GenerationV2ProjectMemory
├── GenerationV2Experiment
├── GenerationV2StatisticsRun
├── GenerationV2QualityReport
├── GenerationV2Event
├── GenerationV2Metrics
└── GenerationV2Log
```

**Tables:** 24 models + 1 enum. All tables prefixed `generation_v2_*`.

---

## 4. New API Endpoints (Phase 0)

| Method | Path | Behavior |
|--------|------|----------|
| GET | `/api/generate/v2/health` | `{ ok, pipelineVersion, phase: 0 }` |
| POST | `/api/generate/v2` | Create stub project → 201 |
| GET | `/api/generate/v2/:id` | ProjectDetailV2 stub from DB |
| GET | `/api/generate/v2/:id/status` | ProjectStatusV2 stub |
| GET | `/api/generate/v2/:id/events` | SSE skeleton (2s poll) |

---

## 5. New Queues

| Queue | Job kind | Worker | V1 isolation |
|-------|----------|--------|--------------|
| `vkr-generation-v2` | `workflow.execute` | `generation-v2-worker.ts` | Separate from `vkr-generation` |

---

## 6. New Interfaces

**Repositories:** `GenerationV2ProjectRepository`, `GenerationV2WorkflowRepository`, `GenerationV2EventRepository`

**Workflow:** `WorkflowInstance`, `WorkflowNode`, `WorkflowState`, `WorkflowExecutor`, `WorkflowRegistry`, `WorkflowCheckpoint`, `WorkflowResume`, `WorkflowRetry`, `WorkflowRollback`, `WorkflowEvents`

**Registries:** `AgentRegistry`, `NodeRegistry`, `PromptRegistry`

**Infrastructure:** `GenerationV2EventBus`, `ModelRouter`, `GenerationV2Logger`, `GenerationV2MetricsRecorder`, `GenerationV2OrchestratorService`

**Domain (Phase N stubs):** `MemoryService`, `KnowledgeService`, `PlannerService`, `RetrievalService`, `WriterService`, `FactService`, `TerminologyService`, `QualityService`, `ExperimentService`, `StatisticsService`, `ExportService`, `DocxService`

---

## 7. TODO Markers (deferred to Phase 1+)

| Location | TODO |
|----------|------|
| `workflow/workflow-executor.ts` | DAG execute |
| `workflow/workflow-checkpoint.ts` | Persist/load checkpoints |
| `workflow/workflow-resume.ts` | Resume from gate |
| `workflow/workflow-retry.ts` | Node retry |
| `workflow/workflow-rollback.ts` | Rollback stack |
| `workflow/workflow-events.ts` | Event bus publish |
| `workflow/workflow-node.ts` | Node execution |
| `models/model-router.ts` | Model routing |
| `adapters/index.ts` | LLM adapter |
| `registry/prompt-registry.ts` | YAML load |
| `events/event-bus.ts` | Redis pub/sub |
| `shared/validation/validator.ts` | ajv integration |
| `generation-v2-worker.ts` | Call workflowExecutor |
| All `*-service.interface.ts` | Business logic per phase |

---

## 8. Scaffold Coverage

| Requirement | Status |
|-------------|--------|
| Folder tree (20 modules) | ✅ |
| Prisma V2 models + migration | ✅ |
| Repository interfaces + Prisma impl | ✅ |
| Workflow engine skeleton | ✅ |
| Registries (agent/node/prompt) | ✅ |
| Model router skeleton | ✅ |
| Event bus interface | ✅ |
| BullMQ queue + worker | ✅ |
| Service interfaces | ✅ |
| DTO / Types | ✅ |
| JSON Schema loader + validation stub | ✅ |
| API routes + validation + SSE | ✅ |
| Logging / Metrics interfaces | ✅ |
| Adapters layer | ✅ |
| Frontend `/generate/v2` pages | ✅ |
| V1 unchanged | ✅ (by design) |

---

## 9. V1 Regression Checklist

Run after `npm run prisma:deploy && npm run build`:

| Check | Expected |
|-------|----------|
| `GET /api/health` | `{ ok: true }` |
| `POST /api/generate/start` | 201, enqueues `vkr-generation` |
| V1 queue `vkr-generation` | Unchanged worker logic |
| `GET /api/generate/:id/events` | V1 SSE works |
| Export download routes | Unchanged |
| Auth `/api/auth/*` | Unchanged |
| Source search (V1 pipeline) | Unchanged in `services/generation/` |
| Existing V1 projects in DB | Unaffected (separate tables) |
| Migrations 0001–0004 | Unchanged; 0005 additive |
| Frontend `/generate` | Unchanged pages |
| Frontend `/generate/v2` | New scaffold only |

---

## 10. Deploy Notes

```bash
cd backend
npm run prisma:deploy   # applies 0005_generation_v2_scaffold
npm run build
npm run dev             # starts v1 + v2 inline workers
```

Env (optional): `GEN_V2_WORKER_CONCURRENCY=1`

---

**STOP:** Phase 0 complete. Do not proceed to Phase 1 without explicit request.
