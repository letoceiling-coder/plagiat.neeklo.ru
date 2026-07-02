# V2 Generation Platform — Master Architecture

> **Статус:** ARCHITECTURE FREEZE v1.0  
> **Дата:** 2026-07-01  
> **Правило:** V1 (`/api/generate`, `services/generation/`) — **неизменен**. V2 — параллельная платформа.

---

## 1. Назначение

**Enterprise AI Research Platform** для подготовки ВКР уровня Synergy. Не чат, не однопроходный генератор — **workflow-driven research system** с агентами, knowledge graph, claim engine и rule-based quality.

**Целевое качество:** 9+/10 (V1 baseline ~4.8/10).

---

## 2. Документы Architecture Freeze

| Документ | Содержание |
|----------|------------|
| [ARCHITECTURE_V2.md](./ARCHITECTURE_V2.md) | Master: обзор, диаграммы, изоляция V1 |
| [WORKFLOW_V2.md](./WORKFLOW_V2.md) | Workflow Engine, State Machine, Events |
| [AGENTS_V2.md](./AGENTS_V2.md) | Agent Registry |
| [MODELS_V2.md](./MODELS_V2.md) | Model Router |
| [PROMPTS_V2.md](./PROMPTS_V2.md) | Prompt Registry + Versioning |
| [KNOWLEDGE_V2.md](./KNOWLEDGE_V2.md) | Knowledge Graph + Knowledge Store |
| [PIPELINE_V2.md](./PIPELINE_V2.md) | Stages, sub-pipelines, chains |
| [DATABASE_V2.md](./DATABASE_V2.md) | ER, conceptual schema |
| [API_V2.md](./API_V2.md) | REST + SSE contract |
| [ROADMAP_V2.md](./ROADMAP_V2.md) | Phased delivery |
| [DECISIONS.md](./DECISIONS.md) | ADR / frozen decisions |

### Data Architecture Freeze

| Document | Content |
|----------|------------|
| [DATA_FLOW.md](./DATA_FLOW.md) | Per-node Input/Output JSON, persistence, lifetime |
| [CONTEXT_FLOW.md](./CONTEXT_FLOW.md) | Agent-visible data slices |
| [MEMORY_FLOW.md](./MEMORY_FLOW.md) | Six memory layers |
| [CLAIM_LIFECYCLE.md](./CLAIM_LIFECYCLE.md) | Claim state machine |
| [TOKEN_BUDGET.md](./TOKEN_BUDGET.md) | Per-agent token/cost limits |
| [CACHE_STRATEGY.md](./CACHE_STRATEGY.md) | Redis / Postgres / RAM tiers |
| [RAG_PIPELINE.md](./RAG_PIPELINE.md) | Retrieval data path |
| [QUALITY_RULES.md](./QUALITY_RULES.md) | Rule Engine specification |
| [SCHEMAS.md](./SCHEMAS.md) | JSON Schema definitions |

---

## 3. Архитектурные принципы

1. **Workflow-first** — нет `runResearch()` / `runPlan()` / `runGenerate()`; только Workflow Engine + Nodes.
2. **Agent Registry** — каждая LLM-задача = зарегистрированный агент со schema I/O.
3. **Knowledge Graph** — источники → chunks → claims → entities → relations → evidence.
4. **Claim Engine** — единственный путь fact-check (не delete-sentences).
5. **Rule Engine** — quality = registry правил + auto-fix + retry.
6. **Event Bus** — decoupled observability и UI progress.
7. **Adapter-only reuse** — V1 `services/generation/*` импортируется, не модифицируется.
8. **Additive DB** — новые таблицы V2, V1 tables untouched.

---

## 4. System Context Diagram

```mermaid
C4Context
  title V2 Generation Platform — System Context

  Person(student, "Student", "Creates VKR via /generate/v2")
  Person(admin, "Admin", "Settings, metrics")

  System(v2platform, "V2 Generation Platform", "Workflow-driven VKR research system")
  System(v1platform, "V1 Generation", "Legacy linear pipeline — unchanged")

  System_Ext(openrouter, "OpenRouter", "LLM + Embeddings")
  System_Ext(sources, "Source APIs", "OpenAlex, Crossref, CyberLeninka")
  System_Ext(neeklo, "Neeklo Parser", "Page extraction")
  System_Ext(ap, "AP Engine", "plagiat.neeklo.ru")
  System_Ext(storage, "Object Storage", "DOCX/PDF")

  Rel(student, v2platform, "HTTPS")
  Rel(student, v1platform, "HTTPS /generate")
  Rel(admin, v2platform, "Settings API")
  Rel(v2platform, openrouter, "LLM calls")
  Rel(v2platform, sources, "Search + metadata")
  Rel(v2platform, neeklo, "Verify + parse")
  Rel(v2platform, ap, "Originality check")
  Rel(v2platform, storage, "Artifacts")
```

---

## 5. Container Diagram

```mermaid
C4Container
  title V2 — Container Diagram

  Container(api, "API Gateway", "Express", "/api/generate/v2")
  Container(worker, "Workflow Worker", "BullMQ", "Executes workflow nodes")
  Container(wf, "Workflow Engine", "TypeScript", "DAG, retry, resume, rollback")
  Container(agents, "Agent Runtime", "TypeScript", "Registry + execution")
  Container(router, "Model Router", "TypeScript", "Purpose → model")
  Container(prompts, "Prompt Registry", "TypeScript", "Versioned prompts")
  Container(kstore, "Knowledge Store", "PostgreSQL + pgvector", "Graph + embeddings")
  Container(events, "AI Event Bus", "Redis Pub/Sub", "Domain events")
  Container(metrics, "AI Metrics", "PostgreSQL", "Tokens, cost, quality")
  Container(rules, "Rule Engine", "TypeScript", "Quality rules")
  Container(export, "Export Engine", "TypeScript", "Word + PDF")
  ContainerDb(pg, "PostgreSQL", "Projects, workflow state, knowledge")
  ContainerDb(redis, "Redis", "Queue, events, session cache")

  Rel(api, worker, "Enqueue workflow job")
  Rel(worker, wf, "Execute node")
  Rel(wf, agents, "Invoke agent")
  Rel(agents, router, "Resolve model")
  Rel(agents, prompts, "Load prompt vN")
  Rel(wf, kstore, "Read/write knowledge")
  Rel(wf, events, "Publish")
  Rel(wf, metrics, "Record")
  Rel(wf, rules, "Evaluate")
  Rel(wf, export, "Finalize")
  Rel(kstore, pg, "Persist")
  Rel(worker, redis, "BullMQ")
```

---

## 6. Component Diagram (logical layers)

```mermaid
flowchart TB
  subgraph Presentation
    API[API V2]
    UI[Frontend /generate/v2]
    SSE[SSE Events]
  end

  subgraph Orchestration
    WE[Workflow Engine]
    SM[State Machine]
    EB[AI Event Bus]
    MET[AI Metrics Collector]
  end

  subgraph Intelligence
    AR[Agent Registry]
    MR[Model Router]
    PR[Prompt Registry]
  end

  subgraph Research
    RC[Research Card Builder]
    ON[Ontology Builder]
    CG[Concept Graph]
    SG[Search Graph]
    SP[Search Planner]
    SV[Source Verifier V2]
  end

  subgraph Knowledge
    KS[Knowledge Store]
    KG[Knowledge Graph]
    RET[Retrieval Engine]
  end

  subgraph Planning
    OP[Outline Planner Chain]
    CP[Chapter Planner]
  end

  subgraph Generation
    WR[Writer Chain]
    CE[Claim Engine]
    MEM[Memory Layers]
  end

  subgraph SubPipelines
    EXP[Experiment Pipeline]
    STA[Statistics Pipeline]
  end

  subgraph Quality
    RE[Rule Engine]
    AP[AP Adapter]
  end

  subgraph Export
    WE2[Word Engine]
    FIN[Finalize]
  end

  subgraph Adapters
    V1[src/generation adapters]
  end

  UI --> API
  API --> WE
  WE --> SM
  WE --> EB
  WE --> AR
  AR --> MR
  AR --> PR
  WE --> RC & ON & SP & OP & WR & EXP & STA & RE & WE2
  SP --> V1
  SV --> V1
  RET --> KS
  KS --> KG
  WR --> MEM & RET & CE
  RE --> AP
  WE2 --> V1
  WE --> MET
  EB --> SSE
```

---

## 7. Deployment Diagram

```mermaid
flowchart LR
  subgraph Client
    Browser[Browser /generate/v2]
  end

  subgraph Edge
    Nginx[Nginx reverse proxy]
  end

  subgraph App["Application Host"]
    API[backend API :3000]
    W1[generation-v2-worker]
    W0[generation-worker V1]
    OW[orders-worker]
  end

  subgraph Data
    PG[(PostgreSQL)]
    RD[(Redis)]
    S3[(Object Storage)]
  end

  subgraph External
    OR[OpenRouter]
    OA[OpenAlex / Crossref]
    NK[Neeklo API]
    AP[AP Service]
  end

  Browser --> Nginx
  Nginx --> API
  API --> RD
  API --> PG
  W1 --> RD
  W1 --> PG
  W1 --> S3
  W1 --> OR
  W1 --> OA
  W1 --> NK
  W1 --> AP
  W0 --> RD
  W0 --> PG
```

---

## 8. V1 Isolation Boundary

```
┌─────────────────────────────────────────────────────────┐
│  UNTOUCHED V1                                           │
│  /api/generate/*  /generate/*  services/generation/*    │
│  vkr-generation queue  GenerationProject tables         │
└─────────────────────────────────────────────────────────┘
                          │
                    import only (adapters)
                          │
                          ▼
┌─────────────────────────────────────────────────────────┐
│  V2 ONLY                                                │
│  /api/generate/v2/*  generation-v2/*  vkr-generation-v2 │
│  GenerationV2* tables  Workflow Engine                  │
└─────────────────────────────────────────────────────────┘
```

---

## 9. Reuse from V1 (adapters)

| V1 Module | V2 Usage |
|-----------|----------|
| `providers/*` | Search Planner execution |
| `source-verifier.ts` | Base verification layer |
| `source-relevance`, `blocklist`, `russia` | Filtering |
| `neeklo-parser.ts` | HTML extraction |
| `llm.chatCompletion` | Via Model Router adapter |
| `synergy-docx.ts` | Word Engine base layer |
| `charts`, `figures-json` | Figures pipeline |
| `bibliography`, `citations` | References module |
| `anti-ai-pass`, `rewrite`, `antiplagiat` | Editor + AP |
| `compliance-spec` | Rule Engine seed rules |
| `preview-html`, `pdf-export`, `storage` | Finalize |

---

## 10. Non-Goals (Freeze)

- Изменение V1 behavior
- Реализация кода в scope Freeze
- Prisma migrations
- Frontend implementation

---

## 11. Version

| Field | Value |
|-------|-------|
| Architecture Version | **2.0-freeze-2** (Data Architecture) |
| Next step | Implementation Phase 0 (after sign-off) |

See [DECISIONS.md](./DECISIONS.md) for frozen architectural decisions.
