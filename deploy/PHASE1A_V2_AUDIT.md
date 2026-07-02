# Phase 1A — Research Foundation Audit

> **Status:** Complete. Stopped before source discovery / Phase 1B.  
> **Rule:** V1 unchanged; Architecture Freeze respected.

---

## 1. Summary

Phase 1A implements the **Research subgraph** through `node.research.search_plan` only:

`init → taxonomy → research_card → ontology → concept_graph → search_graph → search_plan → checkpoint → plan_ready`

**NOT implemented (by scope):** source discovery, OpenAlex, Crossref, CyberLeninka, Parser, Knowledge Store, embeddings, RAG, retrieval, writer, planner, export.

---

## 2. New / Modified Files

### Backend (new)

```
backend/src/services/generation-v2/
├── research/
│   ├── research-pipeline.ts      # Agent runners per node
│   ├── research-subgraph.ts      # Orchestration + API helpers
│   └── research-mock.ts          # Mock artifacts (GEN_MOCK_MODE)
├── memory/research-memory.service.ts
├── registry/agent-runtime.ts
├── registry/bootstrap-agents.ts
├── prompts/bootstrap.ts
├── prompts/research/*.txt          # 7 prompt templates
└── shared/
    ├── types/research.types.ts
    ├── dto/research.dto.ts
    └── schemas/*-1.0.json         # 7 JSON schemas

backend/prisma/migrations/0006_research_memory_json/migration.sql
```

### Backend (modified)

| File | Change |
|------|--------|
| `prisma/schema.prisma` | `researchMemoryJson` on `GenerationV2ResearchCard` |
| `adapters/llm.adapter.ts` | Wraps V1 `chatCompletion` |
| `models/model-router.ts` | Purpose → model routing |
| `registry/agent-registry.ts` | temperature/maxTokens |
| `registry/prompt-registry.ts` | File-based render |
| `workflow/workflow-executor.ts` | Calls research subgraph |
| `queue/generation-v2-worker.ts` | Executes workflow |
| `routes/generate-v2.routes.ts` | Research Card API |

### Frontend (modified)

| File | Change |
|------|--------|
| `lib/generate-v2-api.ts` | start, research-card, approve |
| `pages/generate-v2/V2Landing.tsx` | Topic → start project |
| `pages/generate-v2/V2Research.tsx` | Full Research Card UI |
| `pages/generate-v2/V2Plan.tsx` | Post-approve stub |

**V1 untouched:** `services/generation/*`, `generate.routes.ts`, V1 queue/worker, `/generate` pages.

---

## 3. New API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/generate/v2/:id/research-card` | Card + graphs + searchPlan + status |
| PUT | `/api/generate/v2/:id/research-card` | Edit card fields |
| POST | `/api/generate/v2/:id/research-card/approve` | Confirm card, freeze memory |

Existing: `POST /`, `GET /:id`, `GET /:id/status`, `GET /:id/events`, `GET /health` (phase `1A`).

---

## 4. Prisma Changes

```sql
-- migration 0006
ALTER TABLE generation_v2_research_cards ADD COLUMN researchMemoryJson JSONB;
```

Schema field: `GenerationV2ResearchCard.researchMemoryJson Json?`

---

## 5. UI — Research Card Step

**Route:** `/generate/v2` → topic → `/generate/v2/:id/research`

| State | UI |
|-------|-----|
| `building` | Spinner + progress poll (2s) |
| `ready` | Editable card: subject, goal, tasks, methods, questions, novelty, keywords |
| Collapsible | Search Plan JSON (planned passes, no execution) |
| Approve | Button → `POST …/approve` → redirect `/generate/v2/:id/plan` |

**Components reused:** `PageHeader`, `Spinner`, `btn-primary`, `btn-secondary`, `card`, `input`, `chip` from existing design system.

---

## 6. Demo Flow

1. Open `/generate/v2`, enter topic (≥5 chars), **Начать исследование**
2. Redirect to Research page; worker runs subgraph (mock if `GEN_MOCK_MODE=1`)
3. Status `plan_ready`, Research Card `ready`
4. User edits fields → **Сохранить**
5. **Подтвердить Research Card** → `approvedAt` set, memory frozen
6. Redirect to Plan stub (`plan_ready`) — no text generation, no sources

---

## 7. V1 Regression Checklist

| Check | Expected |
|-------|----------|
| `POST /api/generate/start` | Unchanged |
| `vkr-generation` queue | Unchanged |
| `services/generation/*` | No edits |
| `/generate` frontend | Unchanged |
| V1 DB tables | Unchanged |
| Migrations 0001–0005 | Unchanged |

---

## 8. Agents Registered (Phase 1A)

| Agent ID | Node |
|----------|------|
| `agent.taxonomy.classifier` | taxonomy |
| `agent.research.card_builder` | build_card |
| `agent.research.card_validator` | build_card |
| `agent.ontology.builder` | ontology |
| `agent.concept.graph_builder` | concept_graph |
| `agent.search.graph_builder` | search_graph |
| `agent.search.planner` | search_plan |

---

## 9. Deploy

```bash
cd backend
npm run prisma:deploy   # includes 0006
npm run dev             # GEN_MOCK_MODE=1 for offline demo
```

---

**STOP:** Phase 1A complete. Do not proceed to source discovery / Phase 1B without explicit approval.
