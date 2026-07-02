# Phase 1B.1 — Source Discovery Audit

> **Status:** Complete. Stopped before verification / Knowledge Store.  
> **Rule:** V1 unchanged; all V1 reuse via `generation-v2/adapters/*`.

---

## 1. Summary

Implemented **Search Planner Execution** + **Multi-Pass Search** through V1 provider adapters:

| Component | Path |
|-----------|------|
| OpenAlex adapter | `adapters/openalex.adapter.ts` |
| Crossref adapter | `adapters/crossref.adapter.ts` |
| CyberLeninka adapter | `adapters/cyberleninka.adapter.ts` |
| Parser (Neeklo) adapter | `adapters/parser.adapter.ts` |
| Provider registry | `adapters/source-providers.adapter.ts` |
| Blocklist | `adapters/blocklist.adapter.ts` + `source-discovery/blocklist.ts` |
| Dedup | `adapters/dedupe.adapter.ts` + `source-discovery/deduplication.ts` |
| Source score | `source-discovery/source-score.ts` |
| Ranking | `source-discovery/source-ranking.ts` |
| Candidate pool (Redis) | `source-discovery/candidate-pool.ts` |
| Search planner executor | `source-discovery/search-planner-executor.ts` |
| Discovery handler | `source-discovery/discovery-handler.ts` |

Workflow extended: after `search_plan` → `source_discovery` → checkpoint `after.source_discovery` → `plan_ready`.

**NOT implemented:** Knowledge Store, chunking, embeddings, claims, verification V2, RAG, writer, planner.

---

## 2. New API

| Method | Path | Response |
|--------|------|----------|
| GET | `/api/generate/v2/:id/sources` | `{ items, status, summary, minSources }` |

Updated: `GET /research-card` → `sourcesPreview.count/avgScore` from DB.

Health: `phase: "1B.1"`.

---

## 3. Prisma Changes

**No new models.** Uses existing `GenerationV2Source`:

- `verification: "pending"`
- `scoresJson: { discoveryScore, relevanceScore, rank, passId }`

Research memory updated: `searchPassStats`, `sourceDiscoverySummary`.

---

## 4. Benchmark (test topics)

Run: `cd backend && npx tsx scripts/v2-discovery-benchmark.ts`

With `GEN_MOCK_MODE=1` (default in script):

| Topic | Sources | Avg score | Time | Quality ratio |
|-------|---------|-----------|------|---------------|
| Цифровая трансформация бухучёта (ООО Ромашка) | ~45+ | ~55–65 | <100ms | ~100% |
| LegalTech + ИИ в юридической практике | ~45+ | ~55–65 | <100ms | ~100% |
| Маркетинг e-commerce | ~45+ | ~55–65 | <100ms | ~100% |

With **real APIs** (GEN_MOCK_MODE=0, OPENROUTER optional): expect 30–90s total, 40–120 candidates depending on network.

**Ranking quality metric:** share of top-40 with `discoveryScore ≥ 40` (Architecture Freeze pre-verify threshold).

---

## 5. UI — Sources Step

**Route:** `/generate/v2/:id/sources`

- Summary cards: count, avg score, search time, quality ratio
- Ranked list with score badge, authors, year, provider, pass id
- Link from Research Card page
- Poll while `status === discovering`

---

## 6. V1 Regression

| Check | ✓ |
|-------|---|
| `services/generation/*` unchanged | ✅ |
| `/api/generate` unchanged | ✅ |
| `vkr-generation` queue | ✅ |
| `/generate` frontend | ✅ |

---

## 7. Demo Flow

1. `/generate/v2` → start topic
2. Worker: 1A research + 1B.1 discovery
3. `/generate/v2/:id/sources` — ranked candidates
4. `/generate/v2/:id/research` — card + sourcesPreview
5. Approve card → plan (no verification/knowledge ingest)

---

**STOP:** Phase 1B.1 complete. Next: source verification / Knowledge Store — separate approval.
