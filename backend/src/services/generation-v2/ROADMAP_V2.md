# V2 Implementation Roadmap

> **Prerequisite:** Architecture Freeze sign-off ([DECISIONS.md](./DECISIONS.md))  
> **Rule:** After each phase → V1 regression checklist (unchanged `/api/generate`).

---

## Phase 0 — Foundation Scaffold

**Goal:** Empty V2 shell; V1 untouched.

| Task | Deliverable |
|------|-------------|
| Folder structure per ARCHITECTURE_V2 | `generation-v2/*` modules (stubs) |
| Prisma V2 models | Migration additive only |
| `generate-v2.routes.ts` | Health + start stub |
| `vkr-generation-v2` queue + worker stub | Logs only |
| Workflow Engine skeleton | Node registry, no agents |
| Event bus interface | Redis pub/sub stub |
| Frontend routes `/generate/v2` | Placeholder pages |
| V1 regression script | Documented checklist |

**Exit criteria:** V1 smoke test green; V2 start returns 201.

---

## Phase 1 — Workflow + Research Subgraph

**Goal:** Topic → Research Card → Sources → Knowledge Store (no writing).

| Task | Deliverable |
|------|-------------|
| Workflow Engine | Execute, retry, resume, checkpoint |
| Agent Registry + Model Router + Prompt Registry | Load YAML configs |
| Taxonomy + Research Card agents | ResearchCardV2 |
| Ontology + Concept + Search graph builders | Three-layer expansion |
| Search Planner + discovery adapter | 5-pass search via V1 providers |
| Source Verification V2 handler | Extended scores |
| Knowledge Store ingest | Source→Chunk→Claim→Entity |
| Events: ResearchCompleted, SourcesReady | SSE |
| API: research-card GET | |
| UI: Research Card review step | |

**Exit criteria:** Project reaches `plan_ready` with card + 40 verified sources in Knowledge Store.

---

## Phase 2 — Planning Subgraph

**Goal:** Planner → Critic → Reviewer → Revision → Validator → Approve.

| Task | Deliverable |
|------|-------------|
| Outline planner chain | Max 3 revision loops |
| Chapter planner V2 | Per-chapter plans with expected claims/sources |
| Section sync from outline | DB sections |
| Human gate `gate.plan.approve` | POST confirm |
| API: plan GET/PUT | |
| UI: Plan review (reuse components) | |
| Event: PlanReady | |

**Exit criteria:** User can edit plan, confirm, workflow pauses/resumes correctly.

---

## Phase 3 — Memory + Writing Subgraph

**Goal:** Section generation with memory (no RAG yet).

| Task | Deliverable |
|------|-------------|
| Memory layers 1-5 | Global/Research/Project/Chapter/Section |
| Writer → Reviewer → Editor → Verifier → Approve chain | Per section |
| Assign sources from chapter plan | Prompt stuffing from Knowledge Store |
| Workflow foreach section | Resume per section |
| Events: SectionWritten, ChapterFinished | |
| UI: Progress with V2 stage labels | |

**Exit criteria:** Full text generated; memory updated; V1 still green.

---

## Phase 4 — RAG + Claim Engine

**Goal:** Hybrid retrieval + claim-level fact check.

| Task | Deliverable |
|------|-------------|
| pgvector + embeddings | Chunk + claim vectors |
| Retriever Planner + hybrid search + rerank | |
| Evidence ranking | |
| Claim Engine full pipeline | Extract, verify, cite, status |
| Event: FactFailed + retry branch | |
| Replace V1-style fact-guard | |

**Exit criteria:** Claims stored with evidence links; unsupported claims trigger editor branch.

---

## Phase 5 — Quality Layers

**Goal:** Terminology, consistency, rule engine.

| Task | Deliverable |
|------|-------------|
| Rule Registry v1 (50 rules) | Grow to 200+ |
| Auto-fix + retry | |
| Terminology enforcer agent | |
| Consistency checker agent | |
| API: GET /quality | |
| V1 quality bridge rules | |

**Exit criteria:** Quality report blocks export on hard errors.

---

## Phase 6 — Experiment + Statistics Pipelines

**Goal:** Separate sub-pipelines for empirical theses.

| Task | Deliverable |
|------|-------------|
| Experiment subgraph | Design, protocol, sample spec |
| Statistics subgraph | Compute + table/chart specs |
| Knowledge graph integration | |
| Conditional workflow branches | Skip if experimentType=none |

**Exit criteria:** IT/management empirical topic produces structured experiment + stats artifacts.

---

## Phase 7 — Export + AP

**Goal:** Production artifacts.

| Task | Deliverable |
|------|-------------|
| Export subgraph | Word, References, Finalize |
| Word Engine phase 1 | V1 synergy adapter |
| AP adapter + block export policy | |
| PDF + preview | |
| Figures pipeline integration | |
| Event: ExportFinished | |

**Exit criteria:** DOCX/PDF download; AP threshold enforced.

---

## Phase 8 — DOCX Advanced

**Goal:** Enterprise Word output.

| Task | Deliverable |
|------|-------------|
| Bookmarks + CrossRefs | |
| Real TOC fields | |
| List of Tables / Figures | |
| Appendix content generation | |

**Exit criteria:** Cross-refs validate in Word.

---

## Phase 9 — Observability + Hardening

| Task | Deliverable |
|------|-------------|
| AI Metrics dashboard | Admin API |
| Prompt version admin | |
| Watchdog + stale recovery | Mirror V1 worker |
| Load test 10 concurrent V2 | |
| Benchmark vs BENCHMARK_TOPICS | |

---

## Phase 10 — Quality Target

| Metric | Target |
|--------|--------|
| Internal quality score | ≥ 8.5/10 |
| Source avg composite | ≥ 65 |
| Claim verified rate | ≥ 85% |
| AP originality | ≥ configured threshold |
| Rule pass rate at export | 100% errors, ≥ 95% warnings addressed |

---

## Timeline Estimate (indicative)

| Phase | Duration |
|-------|----------|
| 0 | 1 week |
| 1 | 2-3 weeks |
| 2 | 1-2 weeks |
| 3 | 2 weeks |
| 4 | 2-3 weeks |
| 5 | 2 weeks |
| 6 | 2 weeks |
| 7 | 1-2 weeks |
| 8 | 2 weeks |
| 9 | 1 week |

**Total:** ~16-20 weeks with V1 maintenance parallel.

---

## V1 Regression Checklist (every phase)

```
[ ] POST /api/generate/start → 201
[ ] research_plan → plan_ready
[ ] GET plan, PUT plan, POST confirm
[ ] full_generate → done
[ ] download docx valid
[ ] /generate UI flow unchanged
[ ] No V1 queue job failures
[ ] No migrations touching V1 tables
```

---

## Dependencies Between Phases

```mermaid
flowchart LR
  P0[Phase 0] --> P1[Phase 1]
  P1 --> P2[Phase 2]
  P2 --> P3[Phase 3]
  P3 --> P4[Phase 4]
  P4 --> P5[Phase 5]
  P5 --> P6[Phase 6]
  P5 --> P7[Phase 7]
  P7 --> P8[Phase 8]
  P8 --> P9[Phase 9]
  P6 --> P7
```

Phase 6 can parallel Phase 5 tail if resources allow.
