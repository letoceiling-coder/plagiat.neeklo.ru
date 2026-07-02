# Phase 1B.2 — Source Verification Audit

> **Status:** Complete. Stopped before Knowledge Store / chunking / RAG.  
> **Rule:** V1 unchanged; all V1 reuse via `generation-v2/adapters/*`.

---

## 1. Summary

Implemented **Source Verification V2** per Architecture Freeze (`PIPELINE_V2.md` §5, `DATA_FLOW.md` `node.research.source_verify`):

| Component | Path |
|-----------|------|
| DOI verification | `source-verification/doi-verifier.ts` |
| ISBN verification | `source-verification/isbn-verifier.ts` |
| ISSN verification | `source-verification/issn-verifier.ts` |
| Publisher verification | `source-verification/publisher-verifier.ts` |
| Journal verification | `source-verification/journal-verifier.ts` |
| Author verification | `source-verification/author-verifier.ts` |
| Language detection | `source-verification/language-detector.ts` |
| Country detection | `source-verification/country-detector.ts` |
| Citation count | `source-verification/citation-counter.ts` + `openalex-metadata.ts` |
| Retraction detection | `source-verification/retraction-detector.ts` |
| Composite scoring | `source-verification/verification-scorer.ts` |
| Orchestrator | `source-verification/verify-source.ts` |
| Batch handler | `source-verification/verify-handler.ts` |
| Mock (offline) | `source-verification/verification-mock.ts` |
| V1 adapter | `adapters/source-verifier.adapter.ts`, `adapters/verification.adapter.ts` |

Workflow extended: after `source_discovery` → `source_verify` → checkpoint `after.source_verification` → `plan_ready`.

**NOT implemented:** Knowledge Store, chunking, embeddings, claims, knowledge graph, RAG, retrieval, writer, planner, export.

---

## 2. New API

| Method | Path | Response |
|--------|------|----------|
| GET | `/api/generate/v2/:id/sources/verification` | `{ items, status, report }` |
| POST | `/api/generate/v2/:id/sources/verification/run` | `{ ok, report, items, status }` |
| PATCH | `/api/generate/v2/:id/sources/:sourceId` | `{ ok, item }` — body: `{ userExcluded?, userPinned?, userMandatory? }` |

Health: `phase: "1B.2"`.

Each `item` includes:
- `verificationV2` — full report (DOI confidence, scores, warnings, explainability, scoreBreakdown)
- `userExcluded`, `userPinned`, `userMandatory`
- `verification` status: `verified` | `rejected` | `pending`

---

## 3. Prisma Changes

Migration `0007_source_verification_flags`:

```sql
ALTER TABLE generation_v2_sources ADD userExcluded BOOLEAN DEFAULT false;
ALTER TABLE generation_v2_sources ADD userPinned BOOLEAN DEFAULT false;
ALTER TABLE generation_v2_sources ADD userMandatory BOOLEAN DEFAULT false;
ALTER TABLE generation_v2_sources ADD verifiedAt TIMESTAMP(3);
```

Existing fields used:
- `verificationV2` (Json) — `SourceVerificationV2` schema
- `scoresJson` — extended with `sourceScore`, `verificationScore`, `publisherScore`, `authorScore`, `journalScore`, `doiConfidence`, `finalSourceScore`
- `parsedExcerpt` — updated from V1 `verifyRealSource`

Research memory: `sourceVerificationReport`, `sourceVerificationAvgMs`.

---

## 4. Benchmark

Run: `cd backend && npx tsx scripts/v2-verification-benchmark.ts`

With `GEN_MOCK_MODE=1` (default):

| Metric | Value |
|--------|-------|
| Avg verification time | **2 ms/source** (mock benchmark) |
| Success rate (verified) | **100%** (mock, 9/9 sources) |
| Batch size | 5 concurrent (Architecture Freeze) |

With **real APIs** (`GEN_MOCK_MODE=0`): expect 2–15 s/source (Crossref, OpenAlex, HTML fetch).

Reject rules (Freeze): retracted, `sourceScore < 40`, relevance < 4, blocked URL.

Composite weights: doi 15%, excerpt 15%, relevance 20%, journal 15%, publisher 10%, author 10%, citations 10%, recency 5%.

---

## 5. UI — Verification Step

**Route:** `/generate/v2/:id/sources/verification`

- Summary: verified/rejected counts, success rate, avg source score, avg verify time
- Per source: final score, verification score, status badge, warnings
- Expandable **explainability** + **score breakdown**
- Actions: **Исключить**, **Закрепить**, **Обязательный**
- Manual **Запустить верификацию** (POST run)
- Link from Discovery page (`/sources`)

---

## 6. Regression Checklist V1

| Check | Status |
|-------|--------|
| `services/generation/*` unchanged | ✅ |
| `routes/generate.routes.ts` unchanged | ✅ |
| `generation-queue.ts` / `generation-worker.ts` unchanged | ✅ |
| `/generate` frontend pages unchanged | ✅ |
| V1 reuse only via `generation-v2/adapters/*` | ✅ |
| New code only under `generation-v2/`, `generate-v2/`, migration | ✅ |

---

## 7. Files Changed (V2 only)

**Backend (new):**
- `research/source-verification/*` (17 files)
- `adapters/source-verifier.adapter.ts`, `adapters/verification.adapter.ts`
- `shared/types/verification.types.ts`, `shared/dto/verification.dto.ts`
- `scripts/v2-verification-benchmark.ts`
- `prisma/migrations/0007_source_verification_flags/`

**Backend (modified):**
- `research/research-subgraph.ts` — calls verification after discovery
- `routes/generate-v2.routes.ts` — 3 new endpoints
- `prisma/schema.prisma` — user flags + verifiedAt
- `shared/types/research.types.ts` — memory fields

**Frontend (new):**
- `pages/generate-v2/V2SourcesVerification.tsx`

**Frontend (modified):**
- `App.tsx` — route
- `lib/generate-v2-api.ts` — API client
- `pages/generate-v2/V2Sources.tsx` — link to verification

---

## 8. Stop Point

Phase **1B.2** complete. Next phase (not started): Knowledge Store / chunking / embeddings (Phase 1C+).
