# V2 Cache Strategy

> What lives in memory, Redis, Postgres; invalidation and recomputation.

---

## 1. Storage Tiers

```mermaid
flowchart TB
  subgraph Process
    WM[Worker Memory]
  end
  subgraph Redis
    RQ[Queue + Locks]
    RC[Hot Cache]
    RE[Event Pub/Sub]
  end
  subgraph Postgres
    PG[Source of Truth]
    VEC[pgvector]
  end
  subgraph Object
    S3[DOCX/PDF]
  end

  WM --> RC
  RC --> PG
  PG --> VEC
  PG --> S3
```

---

## 2. Tier Matrix

| Data | Worker RAM | Redis | Postgres | Recompute |
|------|------------|-------|----------|-----------|
| Workflow instance state | during job | lock keys | **primary** | resume from DB |
| Research Card | — | — | **primary** | rebuild from topic |
| Ontology/Concept/Search graphs | — | optional 24h | **primary** | research subgraph |
| Source candidates (pre-verify) | batch | 24h gzip | — | discovery pass |
| Verified sources | — | — | **primary** | re-verify |
| Chunks | — | — | **primary** | re-ingest |
| Embeddings | — | — | **pgvector** | re-embed if model change |
| Claims + Evidence | — | — | **primary** | claim engine |
| Hybrid search results | — | **1h** | FTS index | on miss |
| Evidence packs (section) | during write | 1h | section snapshot | section rewrite |
| RetrieverPlan | — | 1h | section snapshot | plan change |
| Project Memory | — | — | **primary** | section update |
| Chapter Memory | — | — | **primary** | chapter rewrite |
| Prompt templates | process cache | — | version table | deploy |
| Global Memory seeds | process cache | — | global table | admin release |
| Model health | — | **5min** | — | auto |
| SSE event cursor | — | 24h | events table | — |
| Session tracked ids | — | 7d | — | frontend |
| DOCX/PDF | — | — | URL in project | export subgraph |
| Quality rule registry | process cache | — | version table | deploy |
| AP check result | — | — | metadata | ap node |

---

## 3. Redis Key Schema

```
v2:wf:lock:{projectId}                    TTL job duration
v2:disc:candidates:{projectId}            TTL 24h
v2:rag:hybrid:{sectionId}:{queryHash}     TTL 1h
v2:rag:evidence:{sectionId}               TTL 1h
v2:retriever:{sectionId}                  TTL 1h
v2:events:channel:{projectId}             pub/sub no TTL
v2:session:{token}                        TTL 7d
v2:model:health:{modelId}                 TTL 5min
v2:rate:openrouter                        TTL 60s sliding
```

---

## 4. In-Process Caches (Worker)

| Cache | Size | Invalidation |
|-------|------|--------------|
| Prompt Registry loaded prompts | ~5 MB | file hash change |
| Agent Registry | ~100 KB | deploy |
| Model profiles YAML | ~50 KB | deploy |
| Global Memory seeds | ~2 MB | version bump |
| Rule Registry | ~1 MB | version bump |

**Never cache:** section content, user-specific LLM outputs across projects.

---

## 5. Postgres as Source of Truth

**Always read from Postgres on workflow resume:**

- WorkflowInstance.stateJson
- ResearchCard all JSONB columns
- Sources, Chunks, Claims, Sections
- ProjectMemory row
- NodeResult history (optional table)

**Redis is never authoritative** for durable workflow progress.

---

## 6. Invalidation Rules

| Event | Invalidate |
|-------|------------|
| `node.research.source_discovery` re-run | `v2:disc:*`, all `v2:rag:*` for project |
| Source rejected/removed | chunks, embeddings, claims for sourceId; rag keys |
| User edits Research Card | research checkpoint; `v2:rag:*`; plan rows |
| User edits plan | sections content; chapter plans; `v2:rag:*` |
| Section rewrite | `v2:rag:evidence:{sectionId}`, `v2:retriever:{sectionId}`, section memory |
| Claim revision | section content; claim rows; evidence edges |
| Embedding model change | re-embed job; invalidate all vectors project |
| Prompt MAJOR version bump | no cache invalidation needed — pin controls |
| Project delete | cascade all; purge Redis `v2:*:{projectId}` |

---

## 7. Recomputation vs Reuse

| Operation | Reuse if | Recompute if |
|-----------|----------|--------------|
| Hybrid search | same sectionId + queryHash + KB version | card/plan/source change |
| Embeddings | same chunk text hash + modelId | text or model change |
| Source verification | same DOI/URL + verifyVersion | forced re-verify |
| Evidence packs | cached + section not rewritten | writer/editor changed text |
| Quality report | never cached | always fresh at gate |
| DOCX | never cached | always export |
| Summarized source | stored in chunk metadata | re-ingest only |

**KB version:** increment `project.metadata.knowledgeVersion` on each ingest mutate.

---

## 8. Cache-Aside Pattern (RAG)

```
1. queryHash = sha256(retrieverPlan + knowledgeVersion)
2. hit = redis.get(rag:hybrid:{sectionId}:{queryHash})
3. if hit → return
4. else → Postgres FTS + pgvector → merge → redis.set TTL 1h
```

---

## 9. Warm vs Cold Start

| Cold | Warm |
|------|------|
| New project | Resume from checkpoint |
| First section in chapter | Subsequent sections reuse chapter memory from PG |
| Miss Redis RAG | Hit after first section same retrieval query pattern |

---

## 10. Consistency

- Write-through: section approve → Postgres → then delete Redis evidence key (write-invalidate)
- Eventual: metrics async insert
- Strong: workflow checkpoint after each top-level node batch

See [MEMORY_FLOW.md](./MEMORY_FLOW.md), [RAG_PIPELINE.md](./RAG_PIPELINE.md).
