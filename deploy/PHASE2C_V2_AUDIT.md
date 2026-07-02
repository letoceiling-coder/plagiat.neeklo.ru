# Phase 2C — Generation Intelligence Audit

> **Status:** Complete. Stopped before LLM Generation / Writer / Text Generation / Chunking / Embeddings / Retriever / RAG.  
> **Rule:** V1 unchanged; each Writing Package → Generation Task with DAG, cost & token planning (no LLM calls).

---

## 1. Summary

Implemented **Generation Intelligence Layer**:

| Component | Path |
|-----------|------|
| Generation Planner | `generation-intelligence/generation-planner.ts` |
| Model Selector | `generation-intelligence/model-selector.ts` |
| Generation DAG | `generation-intelligence/generation-dag.ts` |
| Retry Strategy | `generation-intelligence/retry-strategy.ts` |
| Cost Planner | `generation-intelligence/cost-planner.ts` |
| Token Planner | `generation-intelligence/token-planner.ts` |
| Parallel Planner | `generation-intelligence/parallel-planner.ts` |
| Merge Planner | `generation-intelligence/merge-planner.ts` |
| Humanizer Strategy | `generation-intelligence/humanizer-strategy.ts` |
| Anti AI Strategy | `generation-intelligence/anti-ai-strategy.ts` |
| Generation Metrics | `generation-intelligence/generation-metrics.ts` |
| Generation Validation | `generation-intelligence/generation-validation.ts` |
| Pipeline + Handler | `generation-intelligence/generation-pipeline.ts`, `generation-handler.ts` |

Each **Writing Package** (section) → **Generation Task** with:

Writing Package, Target Model, Prompt Version, Token Budget, Expected Length, Retry Policy, Merge Policy, Priority, Dependencies, Estimated Cost, Estimated Time, HumanizerStrategy, AntiAiStrategy.

**NOT implemented:** LLM Generation, Writer, Text Generation, Chunking, Embeddings, Retriever, RAG.

---

## 2. Workflow

After Writing Prep (2B), `workflow-executor` runs `runGenerationIntelligenceSubgraphPhase2C`:

1. Load section writing packages from project memory
2. Build generation tasks (model, policies, estimates)
3. Build DAG (dependencies + merge edges)
4. Plan parallel waves + token/cost distribution
5. Validate tasks + caps ($8 / 2M tokens)
6. Persist to `projectMemory.generationTasks`

Checkpoint: `after.generation_intelligence`. Progress: 35%. Health: `phase: "2C"`.

---

## 3. Generation Task Schema

| Field | Source |
|-------|--------|
| writingPackage | Phase 2B |
| targetModel | Model Selector (write/plan/classify) |
| promptVersion | `writer-input@2C.1` |
| tokenBudget | Writing package |
| expectedLength | Section plan target words |
| retryPolicy | maxRetries from env, backoff 5s |
| mergePolicy | sequential_concat / chapter_bundle |
| priority | Writing package priority |
| dependencies | Prior section / chapter chain |
| estimatedCostUsd | Cost planner |
| estimatedTimeMs | Base time + retry overhead |
| humanizerStrategy | Section kind rules |
| antiAiStrategy | Citation density rules |

---

## 4. API

| Method | Path |
|--------|------|
| GET | `/api/generate/v2/:id/generation/tasks` |
| GET | `/api/generate/v2/:id/generation/metrics` |
| GET | `/api/generate/v2/:id/generation/dag` |
| GET | `/api/generate/v2/:id/generation/validation` |
| POST | `/api/generate/v2/:id/generation/plan/run` |

---

## 5. Benchmark

Run: `cd backend && node node_modules/tsx/dist/cli.mjs scripts/v2-generation-intelligence-benchmark.ts`

| Metric | Sample |
|--------|--------|
| **Generation tasks** | **9** |
| **Estimated cost USD** | **$1.19** |
| **Estimated time** | **106400 ms** (~1.8 min parallel plan) |
| **Parallel waves** | **2** |
| **Critical path ms** | **106400** |
| **Token input total** | **9783** |
| **Token output total** | **14931** |
| **Avg input/task** | **1087** |
| **Validation OK** | **true** |
| **Models** | deepseek/deepseek-chat × 9 |

---

## 6. UI

**Route:** `/generate/v2/:id/generation` (`V2Generation.tsx`)

- Task count, estimated cost, time, parallel waves
- Token distribution panel
- Task list with model, cost, time, dependencies
- Run intelligence button
- Link from Writing Prep

---

## 7. Regression Checklist V1

| Check | Status |
|-------|--------|
| V1 generation unchanged | ✅ |
| No LLM writer / text generation | ✅ |
| No chunking / embeddings / RAG | ✅ |
| Writing Package → Task mapping | ✅ |
| Cost cap $8 enforced in validation | ✅ |

---

## 8. Deliverables (Phase 2C)

1. **Full audit** — this document  
2. **Generation Tasks** — `generationTasks[]` (9 section tasks)  
3. **Estimated Cost** — `metrics.totalEstimatedCostUsd`  
4. **Estimated Time** — `metrics.totalEstimatedTimeMs`  
5. **Token Distribution** — `metrics.tokenDistribution`  
6. **Generation UI** — `V2Generation.tsx`  
7. **Regression V1** — section 7  

**Stopped after 2C.**
