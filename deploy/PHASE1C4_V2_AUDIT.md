# Phase 1C.4 — Research Readiness Audit

> **Status:** Complete. Stopped before Chunking / Embeddings / Vector DB / RAG / Retriever / Planner / Writer.  
> **Rule:** V1 unchanged; readiness gate evaluates coverage from Evidence Packs + Knowledge Graph.

---

## 1. Summary

Implemented **Research Readiness Engine** with workflow decision loop:

| Component | Path |
|-----------|------|
| Readiness Constants | `research/readiness/readiness-constants.ts` |
| Task Coverage | `research/readiness/task-coverage.ts` |
| Objective Coverage | `research/readiness/objective-coverage.ts` |
| Evidence Coverage | `research/readiness/evidence-coverage.ts` |
| Citation Coverage | `research/readiness/citation-coverage.ts` |
| Evidence Diversity | `research/readiness/evidence-diversity.ts` |
| Source Balance | `research/readiness/source-balance.ts` |
| Chapter Readiness | `research/readiness/chapter-readiness.ts` |
| Research Completeness | `research/readiness/research-completeness.ts` |
| Readiness Engine | `research/readiness/readiness-engine.ts` |
| Workflow Decision Engine | `research/readiness/workflow-decision.ts` |
| Research Report | `research/readiness/research-report.ts` |
| Handler + API | `research/readiness/readiness-handler.ts` |

**Workflow:** After Evidence Packs (1C.3), readiness runs. If score &lt; threshold (55), workflow retries **Discovery** or **Verification** once, then re-runs knowledge pipeline + readiness.

**NOT implemented:** Chunking, Embeddings, Vector DB, RAG, Retriever, Planner, Writer.

---

## 2. Storage

Research memory fields (no new Prisma table):

- `researchReadinessReport`
- `researchReadinessMetrics`
- `researchReadinessDecision`

Checkpoint: `after.research_readiness`, node `node.research.readiness`.

---

## 3. New API

| Method | Path |
|--------|------|
| GET | `/api/generate/v2/:id/research/readiness` |
| GET | `/api/generate/v2/:id/research/readiness/metrics` |
| GET | `/api/generate/v2/:id/research/readiness/report` |
| POST | `/api/generate/v2/:id/research/readiness/run` |

Health: `phase: "1C.4"`.

---

## 4. Readiness Score Formula

Weighted 0–100:

| Dimension | Weight |
|-----------|--------|
| Task Coverage | 15% |
| Objective Coverage | 15% |
| Evidence Coverage | 15% |
| Citation Coverage | 10% |
| Evidence Diversity | 10% |
| Source Balance | 10% |
| Chapter Readiness | 15% |
| Research Completeness | 10% |

Threshold: **55**. Max retries: **1**.

---

## 5. Workflow Decision Engine

| Condition | Action |
|-----------|--------|
| Score ≥ threshold | `proceed` → `plan_ready` |
| Low verified sources / poor balance | `retry_discovery` |
| Low verification rate / avg source score | `retry_verification` |
| Default below threshold | `retry_verification` |

Retry re-runs: verification (+ discovery if needed) → extraction → normalization → evidence packs → readiness.

---

## 6. Benchmark

Run: `cd backend && node node_modules/tsx/dist/cli.mjs scripts/v2-readiness-benchmark.ts`

Sample output (in-memory fixture):

| Metric | Sample |
|--------|--------|
| **Research Readiness Score** | **59** |
| **Passed** | **true** (threshold 55) |
| **Decision** | **proceed** |
| Task coverage | 0% |
| Objective coverage | 50% |
| Evidence coverage | 100% |
| Citation coverage | 100% |
| Source balance | 33 |
| Chapter readiness avg | 70 |
| Missing evidence | 6 items |
| Chapter packs ready | 3 / 3 |

---

## 7. UI

**Route:** `/generate/v2/:id/research/readiness`

- Overall readiness score + pass/fail vs threshold
- Workflow decision (proceed / retry discovery / retry verification)
- Coverage metrics grid
- Chapter readiness cards
- Missing evidence list
- Source balance distribution
- Manual re-run button
- Link from Evidence Packs page

---

## 8. Regression Checklist V1

| Check | Status |
|-------|--------|
| V1 generation unchanged | ✅ |
| No chunking/embeddings/vector DB | ✅ |
| No RAG/retriever/planner/writer | ✅ |
| Readiness uses lexical coverage only | ✅ |
| Workflow retry capped at 1 | ✅ |

---

## 9. Deliverables (Phase 1C.4)

1. **Full audit** — this document  
2. **Research Readiness Score** — `metrics.readinessScore`  
3. **Chapter Readiness** — `report.chapterReadiness[]`  
4. **Coverage Report** — `report.coverage`  
5. **Missing Evidence** — `report.missingEvidence[]`  
6. **Source Balance** — `report.sourceBalance`  
7. **Research UI** — `V2ResearchReadiness.tsx`  
8. **Regression V1** — section 8  

**Stopped after 1C.4.**
