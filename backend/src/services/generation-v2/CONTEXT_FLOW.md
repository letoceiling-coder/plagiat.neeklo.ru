# V2 Context Flow — Agent Data Visibility

> What data each agent **receives**, **uses**, **ignores**, and **caches**.

---

## 1. Context Flow Diagram

```mermaid
flowchart TD
  RC[ResearchCard]
  KG[KnowledgeGraph]
  CP[ChapterPlan]
  PM[ProjectMemory]
  CM[ChapterMemory]
  EP[EvidencePacks]

  RC --> PL[Outline Planner]
  KG --> PL
  RC --> CPL[Chapter Planner]
  KG --> CPL
  CP --> RP[Retriever Planner]
  PM --> RP
  CP --> RP
  RP --> HS[Hybrid Search]
  KG --> HS
  HS --> RR[Reranker]
  CP --> RR
  RR --> EP
  EP --> WR[Writer]
  RC --> WR
  CP --> WR
  PM --> WR
  CM --> WR
  WR --> RV[Reviewer]
  CP --> RV
  RC --> RV
  WR --> ED[Editor]
  EP --> ED
  RV --> ED
  WR --> VF[Verifier]
  EP --> VF
  VF --> EX[Export]
  CP --> EX
  CL[Claims] --> EX
```

---

## 2. Research Card → Downstream

### Produced once (after `node.research.build_card` + validation)

Full object: [ResearchCard schema](./SCHEMAS.md#researchcard)

### Who receives what

| Consumer | Fields USED | Fields IGNORED | Cached |
|----------|-------------|----------------|--------|
| **Ontology Builder** | topic, domain, academicField, speciality, keyConcepts, requiredStandards | hypothesis, experimentType, tasks | Research Memory |
| **Concept Graph Builder** | keyConcepts, technologies, object, subject, researchQuestions | legalBase full text | Research Memory |
| **Search Graph Builder** | keyConcepts, technologies, keywords, object | novelty, limitations | Research Memory |
| **Search Planner** | all query-relevant fields | expectedStructure narrative | Research Memory 24h |
| **Outline Planner** | goal, tasks, methods, object, subject, expectedStructure, researchType | raw technologies list | Planning checkpoint |
| **Chapter Planner** | goal, tasks, researchQuestions, expectedResults, experimentType, keyConcepts | hypothesis (unless empirical) | ChapterPlan row |
| **Writer** | object, subject, goal, terminology from keyConcepts, requiredStandards (IT/legal) | full tasks array (summary only) | Project Memory glossary seed |
| **Reviewer** | goal, object, subject, researchQuestions | methods detail | — |
| **Consistency Checker** | goal, tasks, object, subject, researchQuestions, expectedResults | technologies | — |
| **Experiment Designer** | experimentType, hypothesis, methods, practicalPart, researchQuestions | outline structure | Experiment JSON |
| **Export (title page)** | topic via project, object | all else | — |

### Compression applied before agent

| Agent | Research Card slice |
|-------|---------------------|
| Writer | `CardBrief`: ≤ 800 tokens — goal, object, subject, 5 keyConcepts, researchType |
| Outline Planner | full card ≤ 2500 tokens |
| Chapter Planner | `CardChapterSlice` per chapter goal alignment |

---

## 3. Planner Chain Context

### Outline Planner

**Receives:**
```json
{
  "researchCard": "CardBrief + researchQuestions + expectedStructure",
  "sourceBriefs": "top 40 sources: title, authors, year, 120-char excerpt",
  "outlineTemplate": "VKR_OUTLINE_TEMPLATE static",
  "conceptGraph": "top 15 concept labels only"
}
```

**Ignores:** raw chunks, embeddings, user session, AP scores

**Caches:** output `VkrOutline` in planning checkpoint

---

### Outline Critic

**Receives:** `{ outline, researchCard: CardBrief, sourceBriefs: titles only }`

**Ignores:** chapter plans (not yet built), evidence packs

**Caches:** `CriticReport` in Planning Memory (log only)

---

### Outline Reviser

**Receives:** `{ outline, issues[] from critic, researchCard: CardBrief }`

**Ignores:** sources full text (titles in issues only)

---

### Outline Reviewer

**Receives:** `{ outline, researchCard: CardBrief, criticHistory: last 3 reports }`

**Ignores:** knowledge graph

---

### Chapter Planner (×3 chapters)

**Receives:**
```json
{
  "researchCard": "CardBrief + expectedResults + experimentType",
  "outlineChapter": "single chapter from VkrOutline",
  "knowledgeIndex": {
    "sourcesByConcept": "map conceptId → sourceIds[]",
    "topClaimsByRelevance": "5 claims per concept"
  },
  "priorChapterPlans": "summaries of chapters 1..N-1"
}
```

**Ignores:** full source excerpts, section text, embeddings

**Caches:** `ChapterPlan` per row in DB

---

## 4. Retrieval Context

### Retriever Planner

**Receives:**
```json
{
  "chapterPlan": "full ChapterPlan for current chapter",
  "sectionSpec": "title, kind, targetWords",
  "projectMemory": "rollingSummary + glossary terms for chapter",
  "researchCard": "object, subject, 3 keyConcepts"
}
```

**Ignores:** full outline, other chapters' section text, figures

**Caches:** `RetrieverPlan` in Section Memory (key: sectionId)

---

### Hybrid Search (handler)

**Receives:** `{ retrieverPlan, projectId }` — loads chunks from Knowledge Store

**Ignores:** LLM outputs, writer text

**Caches:** Redis `rag:hybrid:{sectionId}:{queryHash}` → chunk id list

---

### Reranker Agent

**Receives:**
```json
{
  "candidates": "top 40 chunks: id, 300-char excerpt, sourceScore, title",
  "chapterPlan": "goal, expectedClaims, retrievalQuery",
  "sectionTitle": "string"
}
```

**Ignores:** full chunk text > 300 chars, project rolling summary

**Caches:** `EvidencePack[]` in Section Memory

---

## 5. Writer Chain Context

### Writer

**Receives:** `WriterInput` — see [SCHEMAS.md](./SCHEMAS.md#writerinput)

| Slice | Max tokens |
|-------|------------|
| evidencePacks (8) | ~3200 |
| projectMemory.rollingSummary | ~800 |
| chapterMemory | ~400 |
| chapterPlan | ~600 |
| cardBrief | ~400 |
| citationGuide | ~500 |
| styleRules | ~400 (static) |

**Ignores:** raw ontology tree, search plan, rejected sources, metrics, other sections full text

**Caches:** none (stateless per invocation)

---

### Reviewer

**Receives:**
```json
{
  "text": "section draft",
  "chapterPlan": "goal, expectedClaims, expectedResults",
  "researchCard": "object, subject, goal",
  "constraints": "from chapterPlan"
}
```

**Ignores:** evidence packs, glossary, sources

---

### Editor

**Receives:**
```json
{
  "text": "draft",
  "issues": "from reviewer",
  "evidencePacks": "same 8 packs as writer",
  "cardBrief": "object + subject"
}
```

**Ignores:** full research card, other sections

---

### Verifier (pre-claim-engine)

**Receives:** `{ text, evidencePacks summaries, chapterPlan.expectedClaims }`

**Outputs:** claim flags for inline issues — full Claim Engine runs later document-wide

---

## 6. Post-Write Context

### Claim Engine

**Receives:** all section texts + full Knowledge Graph claims/evidence index

**Ignores:** prompts, retriever plans, Redis cache

---

### Terminology Enforcer

**Receives:** `{ all section texts, projectMemory.glossary }`

**Ignores:** sources, evidence packs

---

### Consistency Checker

**Receives:**
```json
{
  "researchCard": "full",
  "projectMemory": "full",
  "chapterSummaries": "from memory",
  "sectionSummaries": "300 tokens each",
  "chapterPlans": "all",
  "claimStats": "verified %"
}
```

---

### Export

**Receives:** final sections, figures, verified claims (citation map), outline, bookmarkMap

**Ignores:** embeddings, retriever plans, critic reports

---

## 7. Ignore List (global)

These never enter LLM context:

| Data | Reason |
|------|--------|
| `_meta` workflow internals | noise |
| Rejected sources | filtered |
| Raw API responses (OpenAlex) | normalized first |
| Embedding vectors | retrieval only |
| Metrics / cost | observability only |
| User session cookie | auth only |
| V1 generation data | isolation |

---

## 8. Cache vs Fresh

| Data | Always fresh | Cached |
|------|--------------|--------|
| Research Card post-approve | ✓ if user edited | — |
| Evidence packs per section | | ✓ 1h unless section rewritten |
| Hybrid search results | | ✓ Redis 1h |
| Source verification scores | | ✓ permanent DB |
| Writer draft | ✓ each iteration | — |
| Project rolling summary | | ✓ updated after section |

See [CACHE_STRATEGY.md](./CACHE_STRATEGY.md).
