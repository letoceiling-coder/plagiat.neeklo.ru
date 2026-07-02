# V2 RAG Pipeline

> Chunking → Embedding → Hybrid Search → ReRank → Evidence Packs → Prompt Packing → Memory Merge → Dedup.

---

## 1. Pipeline Overview

```mermaid
flowchart TD
  SRC[Verified Source excerpt]
  CH[Chunking]
  EMB[Embedding]
  IDX[Index Postgres FTS + pgvector]
  RP[Retriever Planner]
  BM[BM25 / FTS]
  VEC[Vector search]
  RRF[RRF Merge]
  RR[Reranker Agent]
  ER[Evidence Ranking]
  EP[Evidence Packs]
  PP[Prompt Packing]
  MM[Memory Merge]
  DD[Deduplication]
  WR[Writer Agent]

  SRC --> CH --> EMB --> IDX
  RP --> BM & VEC
  IDX --> BM & VEC
  BM --> RRF
  VEC --> RRF
  RRF --> RR --> ER --> EP --> PP --> MM --> DD --> WR
```

---

## 2. Chunking

### 2.1 Strategies

| Strategy | Source type | Params |
|----------|-------------|--------|
| Semantic | article, book | target 400 tokens, overlap 80 tokens |
| Fixed | law, normative | 1200 chars, overlap 150 |
| Paragraph | HTML fetch | min 60 chars/para, max 800 tokens/para |

### 2.2 Chunk output

```yaml
Chunk:
  id: uuid
  sourceId: uuid
  index: number
  text: string
  tokenCount: number
  charStart / charEnd: number
  metadata:
    strategy: semantic | fixed | paragraph
    language: ru | en | mixed
    heading: string | null
```

### 2.3 Pre-chunk cleaning

- Strip HTML entities
- Normalize whitespace
- `fixMojibake` (V1 adapter)
- Reject chunks < 60 chars or > 2000 tokens

---

## 3. Embedding

### 3.1 When

During `node.knowledge.build_store` — batch all chunks + source-level claims.

On-demand: new claims from statistics pipeline.

### 3.2 Process

```
batch = chunks[id..id+32]
vectors = embedProfile.batch(batch.text)
store GenerationV2Embedding(targetKind=chunk, vector, modelId)
```

### 3.3 Model

Profile `embed` via Model Router — see [MODELS_V2.md](./MODELS_V2.md).

Normalize vectors (L2) before storage.

---

## 4. Hybrid Search

### 4.1 Inputs

```yaml
RetrieverPlan:
  primaryQuery: string
  subQueries: string[]          # max 5
  filters:
    sourceIds: uuid[] | null    # from ChapterPlan
    minSourceScore: 40
    yearMin / yearMax
    language: ru | any
  topK: 40
  hybridWeights:
    lexical: 0.45
    semantic: 0.55
```

### 4.2 Lexical (BM25 / FTS)

```sql
-- conceptual
SELECT chunk_id, ts_rank(tsv, query) AS lex_score
FROM generation_v2_chunks
WHERE project_id = $1 AND tsv @@ plainto_tsquery('russian', $query)
ORDER BY lex_score DESC LIMIT 60
```

### 4.3 Semantic

```sql
-- conceptual
SELECT chunk_id, 1 - (vector <=> $queryVector) AS sem_score
FROM generation_v2_embeddings
WHERE project_id = $1
ORDER BY vector <=> $queryVector LIMIT 60
```

### 4.4 RRF Merge

```
score(chunk) = Σ 1 / (k + rank_i)   k=60
finalScore = 0.45 * norm(lexRRF) + 0.55 * norm(semRRF)
```

Output: `ScoredChunk[]` top 40.

**Cache:** Redis — see [CACHE_STRATEGY.md](./CACHE_STRATEGY.md).

---

## 5. ReRank

### 5.1 Agent input

Top 40 chunks as:

```yaml
RerankInput:
  candidates:
    - chunkId, excerpt300, sourceTitle, sourceScore, conceptTags[]
  chapterPlan:
    goal, expectedClaims[], retrievalQuery
  sectionTitle: string
```

### 5.2 Agent output

```yaml
RerankOutput:
  rankedChunkIds: uuid[]        # ordered
  scores: number[]              # 0-1 relevance
  rationale: string[]           # optional per top 10
```

### 5.3 Fallback

If agent fails: use hybrid score order; take top 20.

---

## 6. Evidence Ranking

Handler (non-LLM) refines reranker output:

```
evidenceScore = 0.40 * rerankScore
              + 0.25 * hybridScore
              + 0.20 * sourceComposite / 100
              + 0.10 * conceptOverlap(chapterPlan, chunkTags)
              + 0.05 * recencyBoost(year)
```

Select top **8** → build **EvidencePack**.

---

## 7. Evidence Packs

```yaml
EvidencePack:
  id: uuid
  chunkId: uuid
  sourceId: uuid
  excerpt: string               # max 700 chars, sentence-aligned
  citationLabel: string         # GOST in-text ready
  sourceScore: number
  evidenceScore: number
  conceptTags: string[]
  claimIds: uuid[]                # related source claims from KG
  metadata:
    doi: string | null
    year: number | null
    matchMethod: hybrid+rerank
```

---

## 8. Prompt Packing

Order in WriterInput (priority high → low):

1. Section title + target words (must)
2. ChapterPlan goal + expectedClaims (must)
3. CardBrief object/subject (must)
4. EvidencePacks 1–8 (must, truncate from bottom if over budget)
5. ProjectMemory rollingSummary
6. ChapterMemory sectionSummaries
7. CitationGuide
8. Style rules (static)

**Truncation policy:** drop lowest evidenceScore packs first; never drop pack #1 if score > 0.7.

Token budget: [TOKEN_BUDGET.md](./TOKEN_BUDGET.md#3-writerinput-packing-budget).

---

## 9. Memory Merge

After retrieval, before writer:

```yaml
MergedContext:
  evidencePacks: EvidencePack[]
  glossarySlice: terms from chapterPlan.expectedTerminology
  priorSectionSummary: from ChapterMemory
  establishedClaimsBrief: top 5 claim texts from ProjectMemory
  retrievalMeta:
    queryHash: string
    packIds: uuid[]
    knowledgeVersion: number
```

Stored in Section Memory for editor loop reuse.

**No re-retrieval** on editor loop unless verifier flags `evidence_insufficient`.

---

## 10. Deduplication

### 10.1 Chunk level (ingest)

- SimHash on chunk text
- If Hamming distance < 3 vs existing chunk same project → skip

### 10.2 Evidence pack level (retrieval)

- Same sourceId: max 2 packs
- Excerpt Jaccard > 0.85: keep higher evidenceScore only
- Same claimId represented: merge citations

### 10.3 Prompt level

- Deduplicate citation labels in CitationGuide
- Merge overlapping excerpts in adjacent packs

---

## 11. Retriever Planner

**Option A (default):** Rule-based from ChapterPlan.retrievalQuery + key concepts

**Option B:** LLM agent if plan query empty or chapter 1 theory

Output feeds hybrid search — see [CONTEXT_FLOW.md](./CONTEXT_FLOW.md#4-retrieval-context).

---

## 12. Failure Modes

| Failure | Fallback |
|---------|----------|
| No embeddings | lexical only, weight 1.0 |
| Empty FTS | semantic only |
| Both empty | assigned sources from ChapterPlan.expectedSources, first chunk each |
| Reranker timeout | hybrid order top 8 |
| All packs below 0.3 score | warning + writer must use qualitative language only |

---

## 13. Metrics

```yaml
RagMetrics:
  retrievalLatencyMs: number
  chunksConsidered: number
  packsSelected: number
  avgEvidenceScore: number
  cacheHit: boolean
  dedupRemoved: number
```

Per section in `GenerationV2Metrics`.

---

## 14. V1 Reuse

| V1 | V2 RAG |
|----|--------|
| top-20 source list in prompt | replaced by Evidence Packs |
| parsedExcerpt | becomes chunks |
| topicRelevanceScore | in sourceScore + filters |
| No embeddings | pgvector |

V1 `getVerifiedSources()` adapter used only for bibliographic metadata, not RAG retrieval.
