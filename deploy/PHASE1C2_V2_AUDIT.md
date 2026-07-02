# Phase 1C.2 — Knowledge Normalization Audit

> **Status:** Complete. Stopped before Chunking / Embeddings / RAG / Writer / Planner.  
> **Rule:** V1 unchanged; Knowledge Graph built without embeddings.

---

## 1. Summary

Implemented **Knowledge Normalization** pipeline per Architecture Freeze:

| Component | Path |
|-----------|------|
| Canonical Entity Engine | `normalization/canonical-entity-engine.ts` |
| Alias Resolver | `normalization/alias-resolver.ts` |
| Concept Normalization | `normalization/concept-normalizer.ts` |
| Relation Normalization | `normalization/relation-normalizer.ts` |
| Claim Merge | `normalization/claim-merger.ts` |
| Evidence Merge | `normalization/evidence-merger.ts` |
| Duplicate Knowledge Detection | `normalization/duplicate-detector.ts` |
| Contradiction Detection | `normalization/contradiction-detector.ts` |
| Confidence Propagation | `normalization/confidence-propagation.ts` |
| Knowledge Graph Builder | `normalization/knowledge-graph-builder.ts` |
| Knowledge Validation | `normalization/knowledge-validator.ts` |
| Orchestrator | `normalization/normalization-pipeline.ts`, `normalization-handler.ts` |

Workflow: after `1C.1` extraction → `runKnowledgeNormalizationPhase1C2` → checkpoint `after.knowledge_normalization`.

**NOT implemented:** Chunking, Embeddings, Vector DB, RAG, Retriever, Writer, Planner.

---

## 2. Prisma Changes

Migration `0009_knowledge_normalization`:

- `GenerationV2KnowledgeGraph` — `graphJson`, `metricsJson`, `validationJson`
- `GenerationV2Entity`: `canonicalId`, `status`
- `GenerationV2Claim`: `canonicalId`, `status` default `active`
- `GenerationV2Concept`: `normalizedLabel`, `canonicalId`

---

## 3. New API

| Method | Path | Response |
|--------|------|----------|
| GET | `/api/generate/v2/:id/knowledge/normalization` | `{ status, metrics, validation }` |
| GET | `/api/generate/v2/:id/knowledge/graph` | `{ graph, metrics, validation }` |
| GET | `/api/generate/v2/:id/knowledge/validation` | `KnowledgeValidationReport` |
| POST | `/api/generate/v2/:id/knowledge/normalize/run` | `{ ok, stats, graph }` |

Updated: `GET /knowledge/metrics` includes normalization fields when graph exists.

Health: `phase: "1C.2"`.

---

## 4. Benchmark Metrics (sample)

Run: `cd backend && npx tsx scripts/v2-normalization-benchmark.ts`

| Metric | Sample value |
|--------|--------------|
| **Merged claims** | **1** |
| **Canonical entities** | **2** |
| **Aliases** | **2** |
| **Contradictions** | **1** |
| Duplicate knowledge pairs | 0 |
| Graph nodes | 6 |
| Graph edges | 1 |
| Validation | valid (with warnings) |

---

## 5. Knowledge UI

**Route:** `/generate/v2/:id/knowledge`

Added section **Normalization (1C.2)**:
- Merged Claims, Canonical Entities, Aliases, Contradictions
- Graph nodes/edges, duplicate KO pairs
- Validation status
- Graph sample preview
- Button **Запустить normalization**

---

## 6. Regression Checklist V1

| Check | Status |
|-------|--------|
| `services/generation/*` unchanged | ✅ |
| V1 routes/queue/worker unchanged | ✅ |
| `/generate` frontend unchanged | ✅ |
| No chunking/embeddings/vector DB | ✅ |
| Graph built without embeddings | ✅ |

---

## 7. Stop Point

Phase **1C.2** complete. Next (not started): **Chunking** (Phase 1C.3+).
