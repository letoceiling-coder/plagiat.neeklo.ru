# V2 Database Design (Conceptual)

> **Freeze:** conceptual schema only. No Prisma migrations in this phase.

---

## 1. ER Diagram

```mermaid
erDiagram
  GenerationV2Project ||--o| GenerationV2ResearchCard : has
  GenerationV2Project ||--o| GenerationV2WorkflowInstance : runs
  GenerationV2Project ||--o{ GenerationV2Source : contains
  GenerationV2Project ||--o{ GenerationV2Section : contains
  GenerationV2Project ||--o{ GenerationV2ChapterPlan : contains
  GenerationV2Project ||--o{ GenerationV2Figure : contains
  GenerationV2Project ||--o{ GenerationV2Event : emits
  GenerationV2Project ||--o{ GenerationV2Metrics : tracks
  GenerationV2Project ||--o{ GenerationV2Log : logs

  GenerationV2Source ||--o{ GenerationV2Chunk : split_into
  GenerationV2Chunk ||--o{ GenerationV2Embedding : vectorized
  GenerationV2Source ||--o{ GenerationV2Claim : yields
  GenerationV2Chunk ||--o{ GenerationV2Evidence : provides

  GenerationV2Claim ||--o{ GenerationV2Evidence : supported_by
  GenerationV2Project ||--o{ GenerationV2Entity : mentions
  GenerationV2Project ||--o{ GenerationV2Concept : defines
  GenerationV2Project ||--o{ GenerationV2Relation : links

  GenerationV2Claim }o--o| GenerationV2Section : appears_in
  GenerationV2Evidence }o--|| GenerationV2Chunk : from
  GenerationV2Evidence }o--|| GenerationV2Source : from

  GenerationV2Project ||--o| GenerationV2ProjectMemory : has
  GenerationV2Project ||--o| GenerationV2Experiment : optional
  GenerationV2Project ||--o| GenerationV2StatisticsRun : optional
  GenerationV2Project ||--o| GenerationV2QualityReport : has

  GenerationV2WorkflowInstance ||--o{ GenerationV2NodeResult : tracks
  GenerationV2WorkflowInstance ||--o{ GenerationV2Checkpoint : stores

  GenerationV2ChapterPlan ||--o{ GenerationV2Section : plans
  GenerationV2Section ||--o{ GenerationV2Claim : generates
```

---

## 2. Core Tables

### GenerationV2Project

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| sessionToken | string | Same semantics as V1 |
| topic | text | |
| pipelineVersion | string | `2.0.0` |
| status | enum string | Workflow state machine |
| progress | int 0-100 | |
| domain | string? | |
| metadata | JSONB | AP scores, timing, budgets |
| previewHtml | text? | |
| docxUrl | string? | |
| pdfUrl | string? | |
| scoreAp | float? | |
| errorText | text? | |
| expiresAt | timestamp? | |
| createdAt / updatedAt | timestamp | |

**No FK to V1 `GenerationProject`.**

### GenerationV2ResearchCard

| Column | Type |
|--------|------|
| id | UUID PK |
| projectId | UUID FK UNIQUE |
| version | int |
| cardJson | JSONB | ResearchCardV2 |
| ontologyJson | JSONB |
| conceptGraphJson | JSONB |
| searchGraphJson | JSONB |
| approvedAt | timestamp? |
| createdAt | timestamp |

### GenerationV2WorkflowInstance

| Column | Type |
|--------|------|
| id | UUID PK |
| projectId | UUID FK UNIQUE |
| workflowId | string |
| workflowVersion | string |
| stateJson | JSONB | completedNodes, frontier, etc. |
| currentState | string | state machine value |
| rollbackStack | JSONB |
| createdAt / updatedAt | timestamp |

### GenerationV2Checkpoint

| Column | Type |
|--------|------|
| id | UUID PK |
| workflowInstanceId | UUID FK |
| name | string |
| blobJson | JSONB |
| createdAt | timestamp |

---

## 3. Knowledge Graph Tables

### GenerationV2Source

Extends V1 source fields + verification V2 scores (JSONB `verificationV2`, `scores`).

### GenerationV2Chunk

| Column | Type |
|--------|------|
| id | UUID PK |
| sourceId | UUID FK |
| projectId | UUID FK |
| chunkIndex | int |
| text | text |
| tokenCount | int |
| metadata | JSONB |

### GenerationV2Embedding

| Column | Type |
|--------|------|
| id | UUID PK |
| targetKind | enum chunk, claim, concept |
| targetId | UUID |
| modelId | string |
| vector | vector(1536) | pgvector |

### GenerationV2Claim

| Column | Type |
|--------|------|
| id | UUID PK |
| projectId | UUID FK |
| sectionId | UUID FK? |
| sourceChunkId | UUID FK? |
| origin | enum |
| text | text |
| type | enum |
| confidence | float |
| status | enum |
| citation | string? |

### GenerationV2Evidence

| Column | Type |
|--------|------|
| id | UUID PK |
| claimId | UUID FK |
| chunkId | UUID FK |
| sourceId | UUID FK |
| excerpt | text |
| matchScore | float |
| matchMethod | string |

### GenerationV2Entity / GenerationV2Concept / GenerationV2Relation

Standard graph storage; `Relation` stores `fromKind`, `fromId`, `toKind`, `toId`, `type`, `weight`.

---

## 4. Planning Tables

### GenerationV2ChapterPlan

| Column | Type |
|--------|------|
| id | UUID PK |
| projectId | UUID FK |
| chapterNum | int |
| planJson | JSONB | ChapterPlanV2 |
| status | draft, approved |
| outlineVersion | int |

### GenerationV2Section

| Column | Type |
|--------|------|
| id | UUID PK |
| projectId | UUID FK |
| chapterPlanId | UUID FK? |
| kind | string |
| chapterNum | int? |
| sortOrder | int |
| title | text |
| targetWords | int |
| content | text? |
| status | string |
| memorySnapshot | JSONB? |

---

## 5. Sub-Pipeline Tables

### GenerationV2Experiment

| Column | Type |
|--------|------|
| id | UUID PK |
| projectId | UUID FK UNIQUE |
| designJson | JSONB |
| protocolJson | JSONB |
| sampleSpecJson | JSONB |
| status | string |

### GenerationV2StatisticsRun

| Column | Type |
|--------|------|
| id | UUID PK |
| projectId | UUID FK |
| inputJson | JSONB |
| resultsJson | JSONB |
| tablesJson | JSONB |
| chartsJson | JSONB |
| createdAt | timestamp |

### GenerationV2QualityReport

| Column | Type |
|--------|------|
| id | UUID PK |
| projectId | UUID FK |
| reportJson | JSONB |
| passed | boolean |
| ruleVersion | string |
| createdAt | timestamp |

---

## 6. Observability Tables

### GenerationV2Event

| Column | Type |
|--------|------|
| id | UUID PK |
| projectId | UUID FK |
| type | string |
| payload | JSONB |
| createdAt | timestamp |

Index: `(projectId, createdAt)`.

### GenerationV2Metrics

| Column | Type |
|--------|------|
| id | UUID PK |
| projectId | UUID FK |
| nodeId | string? |
| agentId | string? |
| modelId | string |
| promptVersion | string? |
| tokensIn / tokensOut | int |
| latencyMs | int |
| retries | int |
| costUsd | decimal |
| error | text? |
| createdAt | timestamp |

### GenerationV2Log

Same shape as V1 `GenerationLog` for human-readable steps.

---

## 7. Configuration Tables (optional Phase 3)

| Table | Purpose |
|-------|---------|
| GenerationV2AgentConfig | Per-agent model override |
| GenerationV2PromptVersion | DB-stored prompt versions |
| GenerationV2RuleVersion | Rule registry snapshots |
| GenerationV2GlobalKnowledge | VAK lists, ontology seeds |

---

## 8. Indexes (critical)

| Table | Index |
|-------|-------|
| Chunk | `(projectId)`, GIN tsvector on text |
| Embedding | ivfflat on vector |
| Claim | `(projectId, sectionId, status)` |
| Event | `(projectId, createdAt DESC)` |
| Source | `(projectId, verification status)` |

---

## 9. Migration Strategy

1. All V2 tables **new** — zero ALTER on V1 tables
2. pgvector extension in separate migration
3. FK cascade delete from `GenerationV2Project`
4. Shared PostgreSQL instance OK

---

## 10. Data Volume Estimates (65-page VKR)

| Entity | Count |
|--------|-------|
| Sources | 40-55 |
| Chunks | 800-2000 |
| Embeddings | same as chunks + claims |
| Claims (source) | 200-600 |
| Claims (generated) | 150-400 |
| Relations | 500-2000 |
| Metrics rows | 500-2000 per project |
| Events | 100-300 per project |
