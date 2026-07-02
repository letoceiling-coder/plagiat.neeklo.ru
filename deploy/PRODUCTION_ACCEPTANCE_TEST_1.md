# Production Acceptance Test №1 — Full Report

> **Date:** 2026-07-02  
> **Environment:** Production server `212.67.9.173` (Docker: `plagiat-postgres-1`, `plagiat-redis-1`, `plagiat-backend-1`)  
> **Mode:** Real LLM (`GEN_MOCK_MODE=0`, `AI_PROVIDER=real`, OpenRouter)  
> **Topic:** Разработка системы искусственного интеллекта для автоматизации подготовки выпускных квалификационных работ  
> **Project ID:** `4096ec20-f438-4cf2-bcf8-8aabd45040ee`  
> **Result:** **COMPLETED** — DOCX exported, all 16 pipeline stages `completed`

---

## Executive Summary

| Metric | Value |
|--------|-------|
| Status | **completed** |
| DOCX | 36 610 bytes · [download](https://plagiat.neeklo.ru/api/files/generation-v2%2F4096ec20-f438-4cf2-bcf8-8aabd45040ee%2F%D0%A0%D0%B0%D0%B7%D1%80%D0%B0%D0%B1%D0%BE%D1%82%D0%BA%D0%B0%20%D1%81%D0%B8%D1%81%D1%82%D0%B5%D0%BC%D1%8B%20%D0%B8%D1%81%D0%BA%D1%83%D1%81%D1%81%D1%82%D0%B2%D0%B5%D0%BD%D0%BD%D0%BE%D0%B3%D0%BE%20%D0%B8%D0%BD%D1%82%D0%B5%D0%BB%D0%BB%D0%B5%D0%BA%D1%82%D0%B0%20%D0%B4%D0%BB%D1%8F%20%D0%B0%D0%B2%D1%82%D0%BE%D0%BC%D0%B0%D1%82%D0%B8%D0%B7%D0%B0%D1%86.docx) |
| Writer cost (tracked) | **$0.197** |
| Writer model | `deepseek/deepseek-chat` |
| Research models | `google/gemini-2.5-flash` |
| Final resume elapsed | **410.5 s** (~6.8 min) |
| Total acceptance wall time | **~62 min** (includes failed attempts + resumes) |

**Artifacts (prod + local copy):**

| Artifact | Server path | Local copy |
|----------|-------------|------------|
| DOCX | `.../acceptance-test-1/4096ec20-.../document.docx` | `deploy/PAT1/4096ec20-.../document.docx` |
| Pipeline logs | `pipeline-logs.json` | ✓ |
| Writer logs | `writer-logs.json` | ✓ |
| Runtime logs | `runtime-logs.json` | ✓ |
| Metrics | `metrics.json` | ✓ |
| Pipeline state | `pipeline-state.json` | ✓ |
| Run logs | `acceptance-test-1/run.log`, `resume.log` | on server |

---

## 1. Pipeline Trace

### 1.1 Stage timings (final completed run — from `pipeline-state`)

| Stage | Status | Elapsed | Cost USD |
|-------|--------|---------|----------|
| Research | completed | 1 ms * | 0 |
| Discovery | completed | 0 ms * | 0 |
| Verification | completed | 0 ms * | 0 |
| Knowledge | completed | 0 ms * | 0 |
| Evidence Packs | completed | 0 ms * | 0 |
| Planning | completed | 192 ms | 0 |
| Writing Packages | completed | 4.9 s | 0 |
| Generation Intelligence | completed | 9.4 s | 0 |
| Execution | completed | 5.5 s | 0 |
| **Writer** | completed | **297.6 s** | **0.197** |
| Section Merge | completed | 6.7 s | 0 |
| Chapter Merge | completed | 7.2 s | 0 |
| References | completed | 6.2 s | 0 |
| TOC | completed | 6.8 s | 0 |
| **DOCX Export** | completed | **7.3 s** | 0 |
| Document Validation | completed | 5.7 s | 0 |

\* Research subgraph stages show ~0 ms in checkpoint because they were marked complete during earlier resume attempts; **actual wall times** from event log (final successful research pass):

| Sub-stage | Start → End | Wall time |
|-----------|-------------|-----------|
| Research (taxonomy → readiness) | 18:55:44 → 19:08:41 | **~13 min** |
| → Discovery | 18:57:14 → 18:58:45 | ~1.5 min |
| → Verification | 18:58:45 → 19:08:20 | ~9.6 min |
| → Knowledge + Normalize + Evidence | 19:08:20 → 19:08:41 | ~21 s |
| Planning → DOCX (post-research) | 19:10:51 → 19:39:12 | **~28 min** |

---

## 2. Research Report

| Metric | Count |
|--------|------:|
| Sources found (total) | **140** |
| Sources verified | **132** |
| Claims | **746** |
| Evidence packs | **136** |
| Concepts | **4** |
| Entities | **470** |
| Readiness score (1C.4) | **89** (decision: proceed) |

---

## 3. Writing Report

| Metric | Value |
|--------|-------|
| Chapters | **3** |
| Sections written | **9** |
| Words (pipeline metrics) | **4 220** |
| Tokens in / out | **8 954 / 11 372** |
| References used | **132** |
| Writer model | `deepseek/deepseek-chat` |
| Generation cost (writer stage) | **$0.197** |
| Writer stage time | **297.6 s (~5.0 min)** |

---

## 4. DOCX Report

| Metric | Value |
|--------|-------|
| File size | **36 610 bytes** |
| Estimated pages (words÷300) | **~29** (target: 65) |
| Paragraphs | 413 |
| Tables | **0** |
| Figures / drawings | **0** |
| Formulas (OMML) | **0** |
| Citation marks `[n]` | **37** |
| Bibliography entries (pipeline) | **132** |
| Table of contents | **Yes** |
| Bibliography section | **Yes** |
| Document validation | **OK** (no errors, no warnings) |

Public URL: see Executive Summary.

---

## 5. Quality Report

Pipeline E2E path does **not** populate per-dimension Writer Quality scores. Values from production run:

| Dimension | Score |
|-----------|------:|
| Structure | — (not computed) |
| Academic Style | — |
| Completeness | — |
| Terminology | — |
| Claims | — |
| Evidence | — |
| Consistency | — |
| References | — |
| **Overall Score** | **null** |
| Document validation | **PASS** (`ok: true`) |
| Pipeline qualityScore | **null** |

---

## 6. Production Report

| Metric | Value |
|--------|-------|
| Cost (writer tracked) | **$0.197** |
| Total resume elapsed | **410.5 s** |
| Acceptance wall time | **~62 min** (multiple attempts) |
| Memory usage | **Not instrumented** in E2E runner |
| CPU usage | **Not instrumented** in E2E runner |
| Errors (during acceptance) | See §10 |
| Warnings | Document validation: none |

---

## 7. Continuous Learning

| Check | Result |
|-------|--------|
| Learning record created | **Yes** — `learn-4096ec20-f438-4cf2-bcf8-8aabd45040ee` |
| In Knowledge Base | **No** (`inKnowledgeBase: false`, composite 69.3 < threshold) |
| Composite Score | **69.3** |
| Prompt | `writer-mvp@3C` |
| Models logged | `deepseek/deepseek-chat`, `google/gemini-2.5-flash` |
| Record path | `data/continuous-learning/records/4096ec20-....json` |

---

## 8. Adaptive Optimization

| Check | Result |
|-------|--------|
| Optimization module on prod | Synced for test (no prior cycle data) |
| Recommendations | **None** — no optimization cycle executed |
| Candidates | **0** |
| Ranking change | **N/A** — insufficient CL history on prod |

---

## 9. Saved Artifacts

**Production server:** `/opt/plagiat/backend/data/pipeline-e2e/acceptance-test-1/4096ec20-f438-4cf2-bcf8-8aabd45040ee/`

**Local copy:** `deploy/PAT1/4096ec20-f438-4cf2-bcf8-8aabd45040ee/`

- `document.docx`
- `pipeline-logs.json`
- `writer-logs.json`
- `runtime-logs.json`
- `metrics.json`
- `pipeline-state.json`

---

## 10. Problems Found (not fixed per PAT1 rules — documented only)

1. **`usage-tracker.ts` P2025** — V2 project ID passed to legacy `GenerationProject.update()` on first real LLM call. Blocked initial runs.
2. **Incomplete ResearchCard from LLM** — missing `tasks`, `researchQuestions`, `expectedResults`, `keyConcepts` arrays caused crashes in readiness/planner/writing (`TypeError: not iterable / slice`).
3. **Writer model 404** — default `anthropic/claude-3.5-sonnet` unavailable on OpenRouter; required `WRITER_CLAUDE_MODEL=deepseek/deepseek-chat`.
4. **Writer timeout 30 s** — `buildLLMRequest` sets `timeoutMs: 30000`, overriding writer timeout; caused Writer stage failures until prod-side bridge adjustment.
5. **Transient LLM JSON errors** — multiple agents (`taxonomy`, `card_builder`, `ontology`, `search.graph_builder`, `concept.graph_builder`) returned invalid JSON on some attempts.
6. **API route unavailable** — `POST /api/generate/v2/run` not exposed on public nginx (404/HTML).
7. **Quality dimensions not computed** — E2E pipeline leaves `qualityScore` null; no Structure/Academic/… breakdown.
8. **Page count mismatch** — target 65 pages vs ~29 estimated from content (~4 220 pipeline words vs ~8 900 DOCX words).
9. **Research stage timing in checkpoint** — elapsedMs ≈ 0 for pre-resume stages; wall times only in event log.
10. **Previous Production Ready E2E (10/10)** ran with `GEN_MOCK_MODE=1` in sprint script — not equivalent to this real-LLM acceptance test.

---

## 11. Verdict

**Production Acceptance Test №1: PASSED (with documented blockers)**

- Full E2E pipeline completed on **production** with **real** Research → Discovery → Verification → Knowledge → Planning → Writing → Writer → Merge → DOCX.
- DOCX generated and saved.
- Continuous Learning record created.
- Multiple production defects surfaced under real-LLM load; listed above for follow-up.

**Stop.**
