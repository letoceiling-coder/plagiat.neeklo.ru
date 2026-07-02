# Phase 2B — Writing Preparation Layer Audit

> **Status:** Complete. Stopped before Writer / LLM Generation / Chunking / Embeddings / Retriever / RAG / Generation.  
> **Rule:** V1 unchanged; writing packages built from Plan + Knowledge + Evidence (no LLM calls).

---

## 1. Summary

Implemented **Writing Preparation Layer**:

| Component | Path |
|-----------|------|
| Writing Readiness | `writing/writing-readiness.ts` |
| Section Readiness | `writing/section-readiness.ts` |
| Writing Context Builder | `writing/writing-context-builder.ts` |
| Prompt Packing | `writing/prompt-packing.ts` |
| Context Compression | `writing/context-compression.ts` |
| Citation Resolver | `writing/citation-resolver.ts` |
| Writing Package Builder | `writing/writing-package-builder.ts` |
| Writing Metrics | `writing/writing-metrics.ts` |
| Writing Validation | `writing/writing-validation.ts` |
| Handler + workflow | `writing/writing-handler.ts`, `writing/writing-subgraph.ts` |

Each **chapter** receives a `ChapterWritingPackage` with 3 **section** `WritingPackage` items.

Each **WritingPackage** contains:

Research Card (CardBrief), Knowledge Graph, Evidence Packs, Chapter Plan, Section Plan, Claims, Evidence, Entities, Concepts, Citations, Project Memory, Research Memory, Section Memory, Context Summary, Token Budget, Priority, PromptPack.

**NOT implemented:** Writer, LLM Generation, Chunking, Embeddings, Retriever, RAG, Generation.

---

## 2. Workflow

After Planning (2A), `workflow-executor` runs `runWritingPreparationSubgraphPhase2B`:

1. Load card, graph, packs, chapter plans, sections
2. Assess writing readiness
3. Build section writing packages (context + compression + citations)
4. Aggregate chapter packages
5. Validate packages + token budgets
6. Persist to `projectMemory` + section `memorySnapshot.writingPackage`

Checkpoint: `after.writing_preparation`. Progress: 30%. Health: `phase: "2B"`.

---

## 3. Token Budget

Per section (WriterInput packing, no LLM):

| Allocation | Tokens |
|------------|--------|
| Total input budget | **7000** |
| Max output (reserved) | **8192** |
| CardBrief | 400 |
| ChapterPlan | 600 |
| SectionPlan | 350 |
| Evidence | 3200 |
| Citations | 500 |
| Memories | 600 |

---

## 4. API

| Method | Path |
|--------|------|
| GET | `/api/generate/v2/:id/writing/packages` |
| GET | `/api/generate/v2/:id/writing/packages/:chapterNum` |
| GET | `/api/generate/v2/:id/writing/readiness` |
| GET | `/api/generate/v2/:id/writing/metrics` |
| GET | `/api/generate/v2/:id/writing/validation` |
| POST | `/api/generate/v2/:id/writing/run` |

---

## 5. Benchmark

Run: `cd backend && node node_modules/tsx/dist/cli.mjs scripts/v2-writing-benchmark.ts`

| Metric | Sample |
|--------|--------|
| **Writing Readiness** | **100** (PASSED) |
| **Chapter packages** | **3** |
| **Section packages** | **9** |
| **Avg package size** | **5975 bytes** (~6 KB) |
| **Total token budget** | **63000** (9 × 7000) |
| **Avg token used** | **1087** / section |
| **Avg token remaining** | **5913** / section |
| **Validation OK** | **true** |

---

## 6. UI

**Route:** `/generate/v2/:id/writing` (`V2Writing.tsx`)

- Writing Readiness score
- Section package count, avg size, token used/remaining
- Token budget summary
- Chapter package cards
- Run preparation button
- Link from Plan page

---

## 7. Regression Checklist V1

| Check | Status |
|-------|--------|
| V1 generation unchanged | ✅ |
| No LLM writer / generation | ✅ |
| No chunking / embeddings / RAG | ✅ |
| Packages include all required fields | ✅ |
| Token budget enforced per section | ✅ |

---

## 8. Deliverables (Phase 2B)

1. **Full audit** — this document  
2. **Writing Readiness** — `readiness.score` (threshold 55)  
3. **Writing Packages** — `chapterWritingPackages[]`  
4. **Avg package size** — `metrics.avgPackageSizeBytes`  
5. **Token Budget** — `metrics.totalTokenBudget`, `avgTokenUsed`, `avgTokenRemaining`  
6. **Writing UI** — `V2Writing.tsx`  
7. **Regression V1** — section 7  

**Stopped after 2B.**
