# V2 Knowledge Graph & Knowledge Store

> Not a cache. A **persistent structured knowledge layer** per project.

---

## 1. Knowledge Graph Model

```mermaid
flowchart TB
  SRC[Source]
  CH[Chunk]
  CL[Claim]
  ENT[Entity]
  CON[Concept]
  REL[Relation]
  EV[Evidence]
  EMB[Embedding]

  SRC -->|has| CH
  CH -->|yields| CL
  CH -->|mentions| ENT
  CL -->|about| ENT
  CL -->|supports| CON
  ENT -->|instance_of| CON
  REL -->|from/to| ENT
  REL -->|from/to| CON
  CL -->|supported_by| EV
  EV -->|from_chunk| CH
  EV -->|from_source| SRC
  CH -->|vector| EMB
  CL -->|vector| EMB
```

---

## 2. Entity Definitions

### 2.1 Source (graph node)

```yaml
SourceNode:
  id: uuid
  projectId: uuid
  bibliographic: { title, authors[], year, doi, isbn, url, publisher, language, country, type }
  verification: SourceVerificationV2    # see PIPELINE_V2
  scores: { source, publisher, author, journal, doiConfidence, composite }
  status: verified | rejected | pending
  ingestedAt: datetime
```

### 2.2 Chunk

```yaml
ChunkNode:
  id: uuid
  sourceId: uuid
  index: number
  text: string
  tokenCount: number
  offsets: { start, end }
  embeddingId: uuid | null
  metadata: { section_hint, page_hint }
```

### 2.3 Claim

```yaml
ClaimNode:
  id: uuid
  projectId: uuid
  origin: source | generated | experiment | statistics
  sourceChunkId: uuid | null
  sectionId: uuid | null              # if generated in VKR text
  text: string
  type: numeric | factual | attribution | legal | methodological
  polarity: supports | contradicts | neutral
  confidence: 0-1
  status: draft | verified | rejected | rewritten
```

### 2.4 Entity

```yaml
EntityNode:
  id: uuid
  projectId: uuid
  label: string
  type: person | organization | law | concept | technology | metric | location
  aliases: string[]
  externalIds: { wikidata?, openalex?, inn? }
```

### 2.5 Concept

```yaml
ConceptNode:
  id: uuid
  projectId: uuid
  label: string
  domain: string
  parentConceptId: uuid | null
  depth: number
  fromOntology: boolean
```

### 2.6 Relation

```yaml
RelationEdge:
  id: uuid
  projectId: uuid
  fromId: uuid
  toId: uuid
  fromKind: entity | concept | claim | source
  toKind: entity | concept | claim | source
  type: cites | defines | contradicts | part_of | implements | regulates | measures
  weight: 0-1
  evidenceIds: uuid[]
```

### 2.7 Evidence

```yaml
EvidenceNode:
  id: uuid
  claimId: uuid
  chunkId: uuid
  sourceId: uuid
  excerpt: string
  matchScore: 0-1
  matchMethod: lexical | semantic | exact_quote | numeric
```

### 2.8 Embedding

```yaml
EmbeddingRecord:
  id: uuid
  targetKind: chunk | claim | concept
  targetId: uuid
  modelId: string
  vector: float[]                     # pgvector
  dimensions: number
  createdAt: datetime
```

---

## 3. Knowledge Store (not cache)

### 3.1 Responsibilities

| Function | Description |
|----------|-------------|
| Ingest | Source → chunks → claims → entities → graph |
| Index | FTS + vector indexes per project |
| Query | Graph traversals + hybrid retrieval |
| Snapshot | Checkpoint for workflow rollback |
| Export | Subgraph for section writer context |
| Lineage | Track claim → evidence → source chain |

### 3.2 Store API (logical)

```
KnowledgeStore.ingestSource(sourceId)
KnowledgeStore.linkClaimToEvidence(claimId, evidenceId)
KnowledgeStore.traverse(fromId, relationTypes, depth)
KnowledgeStore.searchHybrid(query, filters, topK)
KnowledgeStore.getSubgraphForSection(sectionPlan)
KnowledgeStore.snapshot(checkpointName) → blobId
KnowledgeStore.restore(blobId)
```

### 3.3 vs V1

| V1 | V2 Knowledge Store |
|----|-------------------|
| `parsedExcerpt` string | Chunk graph + claims |
| Prompt top-20 list | Retriever + rerank |
| No relations | Full relation edges |
| No embeddings | pgvector indexed |

---

## 4. Ingest Pipeline

```mermaid
sequenceDiagram
  participant WF as Workflow
  participant KS as Knowledge Store
  participant AG as Agents
  participant V1 as V1 Verifier Adapter

  WF->>V1: verifyRealSource
  V1-->>WF: excerpt text
  WF->>KS: create SourceNode
  KS->>KS: chunk(text, strategy=semantic)
  KS->>AG: summarize + claim_extract per chunk batch
  AG-->>KS: claims[], entities[]
  KS->>KS: resolve entities, link relations
  KS->>KS: embed chunks + claims
  KS-->>WF: ingest complete event
```

---

## 5. Chunking Strategy

| Mode | When | Size |
|------|------|------|
| Semantic | Articles, long excerpts | ~400 tokens, overlap 80 |
| Fixed | Laws, short pages | 1200 chars |
| Per-paragraph | HTML fetch | 1 para = 1 chunk min 60 chars |

---

## 6. Graph Queries for Generation

### Chapter Planner input

```
concepts = traverse(research_card.keyConcepts, part_of, depth=2)
sources = sources linked to concepts via relations
claims = top claims by relevance to chapter goal
```

### Writer input

```
evidence = hybrid_search(chapterPlan.retrievalQuery, topK=20)
rerank → top 8 evidence packs with source citation metadata
```

### Claim Engine input

```
for each generated claim:
  match against ClaimNodes + EvidenceNodes
  create/update edges supported_by
```

---

## 7. Storage Backend

| Layer | Technology |
|-------|------------|
| Relational graph | PostgreSQL tables + JSONB adjacency |
| Vectors | pgvector extension `generation_v2_embeddings` |
| FTS | PostgreSQL `tsvector` on chunk.text |
| Hot cache | Redis — query result TTL 10 min per project |

See [DATABASE_V2.md](./DATABASE_V2.md) for ER.

---

## 8. Retention & Isolation

- Graph scoped by `projectId`
- No cross-project queries (except Global Memory read-only templates)
- TTL follows project `expiresAt`
- Cascade delete on project removal

---

## 9. Global vs Project Knowledge

| Scope | Content |
|-------|---------|
| **Global** (read-only) | VAK journal list, law name index, ontology seeds by domain |
| **Project** | All Source→Embedding graph for one VKR |

Global stored in `GenerationV2GlobalKnowledge` — versioned snapshots, not per project.
