# V2 Architecture Decisions (ADR)

> **Status:** FROZEN pending stakeholder sign-off  
> **Version:** freeze-1.0  
> **Date:** 2026-07-01

---

## ADR-001: Parallel platform, zero V1 changes

**Decision:** V2 lives in `generation-v2/`, `/api/generate/v2`, `/generate/v2`. V1 code paths are immutable for V2 work.

**Rationale:** Production stability; A/B quality comparison.

**Consequences:** Duplicate Prisma models; adapter layer required.

**Status:** ✅ Frozen

---

## ADR-002: Workflow Engine instead of linear orchestrator

**Decision:** No `runResearch()` / `runPlan()` / `runGenerate()`. All work via Workflow DAG + Nodes.

**Rationale:** Retry, resume, rollback, parallel passes, human gates, observability.

**Alternatives rejected:** Enhanced `orchestrator.ts` (would modify V1 pattern).

**Status:** ✅ Frozen

---

## ADR-003: Single workflow job with internal checkpoints

**Decision:** One BullMQ job type `workflow.execute` with checkpoint resume — not 3 separate jobs like V1.

**Rationale:** Workflow Engine owns state; avoids job ordering bugs.

**Alternatives considered:**
- 3 jobs (mirror V1) — rejected: splits workflow state
- One job per node — rejected: queue overhead

**Status:** ✅ Frozen

---

## ADR-004: pgvector for embeddings

**Decision:** PostgreSQL pgvector in same DB as project data.

**Rationale:** Single datastore; transactional consistency with Knowledge Store.

**Alternatives considered:**
- Redis Stack — deferred as optional cache layer only
- External Pinecone — rejected: ops complexity

**Status:** ✅ Frozen (Phase 4)

---

## ADR-005: AP blocks export in V2

**Decision:** Unlike V1, V2 **does not export** if originality below `target_uniqueness` after max rewrite iterations.

**Rationale:** Enterprise quality guarantee.

**V1 behavior:** unchanged (warning only).

**Status:** ✅ Frozen

---

## ADR-006: Research Card human review step

**Decision:** UI includes `/generate/v2/:id/research` step before plan review.

**Rationale:** Card drives entire pipeline; user validation reduces off-topic generation.

**Optional:** User can skip edits and proceed with auto-generated card.

**Status:** ✅ Frozen

---

## ADR-007: Prompt & Rule versioning

**Decision:** Prompts and quality rules are versioned artifacts pinned to `Workflow.version`.

**Rationale:** Reproducibility, audit, rollback.

**Status:** ✅ Frozen

---

## ADR-008: Claim Engine replaces sentence deletion

**Decision:** V2 fact-check only through Claim Engine. V1 `strictFactGuard` not used in V2.

**Rationale:** Preserve content; auditable evidence chain.

**Status:** ✅ Frozen

---

## ADR-009: Experiment and Statistics as separate workflow subgraphs

**Decision:** Not embedded in writer agents; dedicated pipelines with structured JSON outputs.

**Rationale:** Separation of concerns; real stats computation.

**Status:** ✅ Frozen

---

## ADR-010: Model Router — no hardcoded models

**Decision:** All model IDs in YAML profiles; resolved at runtime.

**Fallback chain:** override → agent config → purpose env → settings → profile → V1 env.

**Status:** ✅ Frozen

---

## ADR-011: Knowledge Store vs Cache

**Decision:** Rename and redesign as **Knowledge Store** with graph schema — not ephemeral cache.

**Rationale:** Claims, relations, evidence require persistence.

**Status:** ✅ Frozen

---

## ADR-012: Event bus via Redis Pub/Sub + DB persist

**Decision:** Events published to Redis; persisted to `GenerationV2Event` for SSE replay.

**Rationale:** Decouple workflow from UI; support `cursor` resume.

**Status:** ✅ Frozen

---

## ADR-013: DOCX phased delivery

**Decision:** Phase 7 uses V1 `synergy-docx` adapter; Phase 8 adds TOC fields, cross-refs, LoT/LoF.

**Rationale:** Reduce Phase 7 risk.

**Status:** ✅ Frozen

---

## ADR-014: UTF-8 prompt files only

**Decision:** All prompts in external `.txt` files; CI mojibake gate.

**Rationale:** V1 writer mojibake bug must not recur.

**Status:** ✅ Frozen

---

## ADR-015: Reuse V1 via adapters only

**Decision:** Import from `services/generation/*` without modification.

**Allowed adapters:** providers, verifier, synergy-docx, charts, antiplagiat, rewrite, llm.

**Status:** ✅ Frozen

---

## Open Questions (require sign-off)

| ID | Question | Recommendation | Decision |
|----|----------|----------------|----------|
| OQ-1 | Min sources V2 | Keep 40 target / 8 hard min | ⏳ Pending |
| OQ-2 | Claim confidence threshold | 0.6 default | ⏳ Pending |
| OQ-3 | Max outline revision loops | 3 | ⏳ Pending |
| OQ-4 | Admin prompt edit in UI | Phase 9 | ⏳ Pending |
| OQ-5 | Retraction Watch API key | Optional external service | ⏳ Pending |

---

## Sign-off Checklist

- [ ] Architecture diagrams reviewed
- [ ] ER diagram approved
- [ ] API contract approved
- [ ] Roadmap phases accepted
- [ ] ADR-003 (single workflow job) confirmed
- [ ] ADR-004 (pgvector) confirmed
- [ ] ADR-005 (AP block) confirmed
- [ ] ADR-006 (research UI step) confirmed

**Approved by:** _______________  
**Date:** _______________

---

## Document Index

| Doc | Purpose |
|-----|---------|
| [ARCHITECTURE_V2.md](./ARCHITECTURE_V2.md) | Master + diagrams |
| [WORKFLOW_V2.md](./WORKFLOW_V2.md) | Engine, state machine |
| [AGENTS_V2.md](./AGENTS_V2.md) | Agent registry |
| [MODELS_V2.md](./MODELS_V2.md) | Model router |
| [PROMPTS_V2.md](./PROMPTS_V2.md) | Prompt registry |
| [KNOWLEDGE_V2.md](./KNOWLEDGE_V2.md) | Knowledge graph |
| [PIPELINE_V2.md](./PIPELINE_V2.md) | Stages, events, metrics |
| [DATABASE_V2.md](./DATABASE_V2.md) | ER, tables |
| [API_V2.md](./API_V2.md) | REST contract |
| [ROADMAP_V2.md](./ROADMAP_V2.md) | Phases |
| [DECISIONS.md](./DECISIONS.md) | This file |
