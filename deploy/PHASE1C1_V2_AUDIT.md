# Phase 1C.1 — Knowledge Extraction Audit

> **Status:** Complete. Stopped before Chunking / Embeddings / RAG / Writer / Planner.  
> **Rule:** V1 unchanged; Knowledge Store works only with Knowledge Objects.

---

## 1. Summary

Implemented **Knowledge Extraction** per Architecture Freeze (`node.knowledge.build_store`, `KNOWLEDGE_V2.md`):

| Component | Path |
|-----------|------|
| Knowledge Object builder | `knowledge/knowledge-builder.ts` |
| Summary extraction | `knowledge/extractors/summary-extractor.ts` |
| Claim extraction | `knowledge/extractors/claim-extractor.ts` |
| Entity extraction | `knowledge/extractors/entity-extractor.ts` |
| Concept extraction | `knowledge/extractors/concept-extractor.ts` |
| Relation extraction | `knowledge/extractors/relation-extractor.ts` |
| Evidence extraction | `knowledge/extractors/evidence-extractor.ts` |
| Knowledge Store | `knowledge/knowledge-store.ts` |
| Ingest handler | `knowledge/knowledge-handler.ts` |
| Metrics | `knowledge/knowledge-metrics.ts` |

Each **verified** source (non-excluded) automatically becomes a **Knowledge Object** after verification in the research workflow.

Knowledge Object contains: **Source**, **Summary**, **Claims**, **Entities**, **Concepts**, **Relations**, **Evidence**, **Metadata**.

**NOT implemented:** Chunking, Embeddings, RAG, Retrieval, Writer, Planner.

---

## 2. Prisma Changes

Migration `0008_knowledge_objects`:

```prisma
model GenerationV2KnowledgeObject {
  id         String   @id @default(uuid())
  projectId  String
  sourceId   String   @unique
  summary    String
  status     String   @default("ingested")
  objectJson Json     // full KnowledgeObject
  metadata   Json?
  ingestedAt DateTime @default(now())
  updatedAt  DateTime @updatedAt
}
```

Normalized graph rows (no chunks in 1C.1):
- `GenerationV2Claim` — `origin: source`, `chunkId` null
- `GenerationV2Entity`, `GenerationV2Concept`, `GenerationV2Relation`
- `GenerationV2Evidence` — `chunkId` null, excerpt from source text

Research memory: `knowledgeIngestStats`.

---

## 3. New API

| Method | Path | Response |
|--------|------|----------|
| GET | `/api/generate/v2/:id/knowledge` | `{ items, status, metrics }` |
| GET | `/api/generate/v2/:id/knowledge/metrics` | `KnowledgeMetricsResponse` |
| GET | `/api/generate/v2/:id/knowledge/:sourceId` | `{ object: KnowledgeObject }` |
| POST | `/api/generate/v2/:id/knowledge/run` | `{ ok, stats, items, status, metrics }` |

Health: `phase: "1C.1"`.

Workflow checkpoint: `after.knowledge_ingest`, node `node.knowledge.build_store`.

---

## 4. Extraction Metrics (benchmark)

Run: `cd backend && npx tsx scripts/v2-knowledge-benchmark.ts`

With mock sources (benchmark, 3 sources):

| Metric | Value |
|--------|-------|
| **Total claims** | **9** |
| **Total entities** | **9** |
| **Total relations** | **20** |
| Avg claims/source | 3.0 |
| Evidence | 1 per claim (lexical) |

---

## 5. Knowledge UI

**Route:** `/generate/v2/:id/knowledge`

- Metrics cards: Knowledge Objects, Claims, Entities, Relations, avg claims/source
- List of Knowledge Objects with summary + counts
- Expandable detail: claims, entities, concepts, relations, evidence
- Manual **Запустить extraction**
- Link from Verification page

---

## 6. Regression Checklist V1

| Check | Status |
|-------|--------|
| `services/generation/*` unchanged | ✅ |
| `routes/generate.routes.ts` unchanged | ✅ |
| V1 queue/worker unchanged | ✅ |
| `/generate` frontend unchanged | ✅ |
| No chunking/embeddings created in 1C.1 | ✅ |
| V1 reuse only via adapters (no new V1 imports in knowledge/) | ✅ |

---

## 7. Files Changed

**Backend (new):** `knowledge/*`, `shared/types/knowledge.types.ts`, migration `0008`, `scripts/v2-knowledge-benchmark.ts`

**Backend (modified):** `research-subgraph.ts`, `generate-v2.routes.ts`, `schema.prisma`

**Frontend (new):** `V2Knowledge.tsx`

**Frontend (modified):** `App.tsx`, `generate-v2-api.ts`, `V2SourcesVerification.tsx` (link)

---

## 8. Stop Point

Phase **1C.1** complete. Next (not started): **Chunking** (Phase 1C.2+).
