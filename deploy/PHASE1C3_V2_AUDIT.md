# Phase 1C.3 — Evidence Packs Audit

> **Status:** Complete. Stopped before Chunking / Embeddings / RAG / Writer / Planner.  
> **Rule:** V1 unchanged; packs built from Knowledge Graph without vectors.

---

## 1. Summary

Implemented **Evidence Packs** from normalized Knowledge Graph:

| Component | Path |
|-----------|------|
| Evidence Pack Builder (source) | `evidence-packs/evidence-pack-builder.ts` |
| Topic Pack Builder | `evidence-packs/topic-pack-builder.ts` |
| Chapter Pack Builder | `evidence-packs/chapter-pack-builder.ts` |
| Evidence Ranking | `evidence-packs/evidence-ranking.ts` |
| Coverage Analysis | `evidence-packs/coverage-analysis.ts` |
| Missing Knowledge Detector | `evidence-packs/missing-knowledge-detector.ts` |
| Knowledge Completeness | `evidence-packs/knowledge-completeness.ts` |
| Evidence Validation | `evidence-packs/evidence-validator.ts` |
| Handler | `evidence-packs/evidence-pack-handler.ts` |

Each **Knowledge Graph** (after 1C.2) automatically becomes Evidence Packs in workflow.

**Evidence Pack contains:** Topic, Summary, Claims, Evidence, Entities, Concepts, Relations, Citations, Confidence, Coverage.

**NOT implemented:** Chunking, Embeddings, Vector DB, RAG, Retriever, Planner, Writer.

---

## 2. Prisma Changes

Migration `0010_evidence_packs`:

```prisma
model GenerationV2EvidencePack {
  id, projectId, packType, packKey, topic, summary
  packJson, confidence, coverage, rankedScore
  citationsJson, metadata
  @@unique([projectId, packType, packKey])
}
```

Research memory: `evidencePackStats`, `evidencePackValidation`.

---

## 3. New API

| Method | Path |
|--------|------|
| GET | `/api/generate/v2/:id/evidence-packs` |
| GET | `/api/generate/v2/:id/evidence-packs/metrics` |
| GET | `/api/generate/v2/:id/evidence-packs/validation` |
| GET | `/api/generate/v2/:id/evidence-packs/:packId` |
| POST | `/api/generate/v2/:id/evidence-packs/run` |

Health: `phase: "1C.3"`. Checkpoint: `after.evidence_packs`, node `node.knowledge.evidence_packs`.

---

## 4. Benchmark Metrics

Run: `cd backend && npx tsx scripts/v2-evidence-packs-benchmark.ts`

| Metric | Sample |
|--------|--------|
| **Evidence packs** | **5** (1 source + 1 topic + 3 chapter) |
| **Coverage** | **0.75** |
| **Missing knowledge** | **4 items** |
| **Avg confidence** | **0.76** |
| **Knowledge completeness** | **0.696** |

Pack types per project: `1 topic + 3 chapter + N source` (N = verified sources count).

---

## 5. UI

**Route:** `/generate/v2/:id/evidence-packs`

- Metrics: pack count, coverage %, avg confidence, completeness
- Missing knowledge list
- Pack cards (topic/chapter/source) with confidence, coverage, claims/evidence/citations
- Expandable pack detail
- Link from Knowledge page

---

## 6. Regression Checklist V1

| Check | Status |
|-------|--------|
| V1 generation unchanged | ✅ |
| No chunking/embeddings/vector DB | ✅ |
| No RAG/retriever/writer | ✅ |
| Evidence ranking lexical only | ✅ |

---

## 7. Stop Point

Phase **1C.3** complete. Chunking — next phase, not started.
