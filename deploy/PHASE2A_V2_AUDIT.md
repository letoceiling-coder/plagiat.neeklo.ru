# Phase 2A — Planning Layer Audit

> **Status:** Complete. Stopped before Chunking / Embeddings / Vector DB / Retriever / RAG / Writer / Generation.  
> **Rule:** V1 unchanged; planning built from Research Card + Knowledge Graph + Evidence Packs + Readiness.

---

## 1. Summary

Implemented **Planning Layer** with full outline → critic → revision → validator → approval chain and chapter/section planning:

| Component | Path |
|-----------|------|
| Research Planner (context loader) | `planner/research-planner.ts` |
| Outline Generator | `planner/outline-generator.ts` |
| Outline Critic | `planner/outline-critic.ts` |
| Outline Revision | `planner/outline-revision.ts` |
| Outline Validator | `planner/outline-validator.ts` |
| Outline Approval | `planner/outline-approval.ts` |
| Chapter Planner | `planner/chapter-planner.ts` |
| Section Planner | `planner/section-planner.ts` |
| Chapter Readiness (planning) | `planner/chapter-readiness.ts` |
| Planning Metrics | `planner/planning-metrics.ts` |
| Planning Validation | `planner/planning-validation.ts` |
| Planning Pipeline | `planner/planning-pipeline.ts` |
| Handler + workflow | `planner/planning-handler.ts`, `planner/planning-subgraph.ts` |

Each **chapter** is built from: Research Card, Knowledge Graph, Evidence Packs (chapter-N), Research Readiness.

Each **section** contains: Goal, Scope, Expected Claims, Expected Evidence Packs, Expected Concepts, Expected Entities, Expected Citations, Expected Tables, Expected Figures, Expected Conclusion.

**NOT implemented:** Chunking, Embeddings, Vector DB, Retriever, RAG, Writer, Generation.

---

## 2. Workflow

After Research Readiness (1C.4), `workflow-executor` runs `runPlanningSubgraphPhase2A`:

1. Load planning context (card, graph, packs, readiness)
2. Generate outline (VKR template adapted to topic/object)
3. Critic → Revision loop (max 3)
4. Outline validator + planning validation
5. Auto-approve if validation passes
6. Chapter plans + section plans → `GenerationV2ChapterPlan` + `GenerationV2Section`
7. Outline + metrics → `GenerationV2ProjectMemory`

Checkpoint: `after.planning`. Status: `plan_ready` (progress 25%).

---

## 3. Storage

| Data | Location |
|------|----------|
| Outline | `projectMemory.memoryJson.planningOutline` |
| Metrics | `projectMemory.memoryJson.planningMetrics` |
| Validation | `projectMemory.memoryJson.planningValidation` |
| Chapter plans | `GenerationV2ChapterPlan.planJson` |
| Section specs | `GenerationV2Section.memorySnapshot` |

---

## 4. API

| Method | Path |
|--------|------|
| GET | `/api/generate/v2/:id/plan` |
| GET | `/api/generate/v2/:id/plan/metrics` |
| GET | `/api/generate/v2/:id/plan/validation` |
| POST | `/api/generate/v2/:id/plan/run` |
| POST | `/api/generate/v2/:id/plan/approve` |

Health: `phase: "2A"`.

---

## 5. Outline Score

Weighted from:

- Outline structural validation (3×3 chapters/sections, intro/conclusion/bib)
- Research readiness pass bonus
- Evidence pack coverage
- Critic issues resolved
- Chapter readiness average (15%)

Threshold for auto-approval: **60** (`OUTLINE_SCORE_MIN`).

---

## 6. Benchmark

Run: `cd backend && node node_modules/tsx/dist/cli.mjs scripts/v2-planning-benchmark.ts`

Sample fixture output (in-memory):

| Metric | Sample |
|--------|--------|
| **Outline Score** | **87** |
| **Chapter plans** | **3** |
| **Section plans** | **9** |
| **Critic iterations** | **1** |
| **Validation OK** | **true** |
| **Chapter readiness avg** | **78** |
| **Approval** | **approved** |

---

## 7. UI

**Route:** `/generate/v2/:id/plan` (`V2Plan.tsx`)

- Outline score, chapter/section counts, chapter readiness avg
- Outline tree (intro + 3 chapters × 3 sections + conclusion)
- Chapter plan cards with expandable section specs (goal, scope, claims, packs, conclusion)
- Run planning + approve outline buttons
- Link from Research Readiness page

---

## 8. Regression Checklist V1

| Check | Status |
|-------|--------|
| V1 generation unchanged | ✅ |
| No chunking/embeddings/vector DB | ✅ |
| No retriever/RAG/writer/generation | ✅ |
| Rule-based planning only | ✅ |
| Section plans include all required fields | ✅ |

---

## 9. Deliverables (Phase 2A)

1. **Full audit** — this document  
2. **Outline Score** — `metrics.outlineScore`  
3. **Chapter Plans** — `chapterPlans[]` with section plans  
4. **Planning Metrics** — `PlanningMetrics`  
5. **Planning UI** — `V2Plan.tsx`  
6. **Regression V1** — section 8  

**Stopped after 2A.**
