# Phase 3A — Writer MVP Audit

> **Status:** Complete. First production Writer — **single agent, single section**, stub-claude via LLM Runtime adapter.  
> **Rule:** Phases 0–2F unchanged; no Reviewer chain, no RAG, no real Claude API.

---

## 1. Summary

Implemented **Writer MVP** — one section generation pipeline:

```
WriterInput → LLMRequest → LLM Runtime (stub-claude) → Provider Adapter
→ JSON validation → WriterMvpOutput → Writer Artifact → Orchestrator handoff
```

| Component | Path |
|-----------|------|
| Writer Engine | `writer-mvp/writer-engine.ts` |
| Input Builder | `writer-mvp/writer-input-builder.ts` |
| Claude Provider Adapter | `writer-mvp/claude-provider-adapter.ts` |
| Stub Section Generator | `writer-mvp/stub-section-generator.ts` |
| JSON Validator | `writer-mvp/writer-json-validator.ts` |
| Artifact Builder | `writer-mvp/writer-artifact.ts` |
| Handler + API | `writer-mvp/writer-handler.ts` |
| Types | `shared/types/writer-mvp.types.ts` |

**NOT implemented:** Reviewer, Fact Checker, Citation Validator, Consistency, Academic Style, Terminology, Humanizer, Quality Gate, Chunking, Embeddings, Retriever, RAG, real Claude API.

---

## 2. New Files

```
backend/src/services/generation-v2/shared/types/writer-mvp.types.ts
backend/src/services/generation-v2/writer-mvp/writer-mvp.constants.ts
backend/src/services/generation-v2/writer-mvp/writer-input-builder.ts
backend/src/services/generation-v2/writer-mvp/claude-provider-adapter.ts
backend/src/services/generation-v2/writer-mvp/stub-section-generator.ts
backend/src/services/generation-v2/writer-mvp/writer-json-validator.ts
backend/src/services/generation-v2/writer-mvp/writer-artifact.ts
backend/src/services/generation-v2/writer-mvp/writer-engine.ts
backend/src/services/generation-v2/writer-mvp/writer-handler.ts
backend/src/services/generation-v2/writer-mvp/index.ts
backend/scripts/v3-writer-mvp-benchmark.ts
frontend/src/pages/generate-v2/V2Writer.tsx
deploy/PHASE3A_V2_AUDIT.md
```

**Modified:** `generate-v2.routes.ts`, `generate-v2-api.ts`, `App.tsx`, `V2WriterPlatform.tsx`

**Prisma:** none — `projectMemory.writerMvpResult`, `writerMvpMetrics`

---

## 3. Writer Contract (Implementation)

### WriterProviderAdapter

```typescript
interface WriterProviderAdapter {
  readonly providerId: "stub-claude";
  readonly modelId: "stub-claude/sonnet";
  execute(request: LLMRequest, writerInput: WriterInput, writingPackage: WritingPackage): Promise<{
    json: WriterProviderJsonPayload;
    runtimeUsage: { inputTokens; outputTokens; totalTokens };
    latencyMs: number;
  }>;
}
```

Swap `StubClaudeWriterAdapter` → `ClaudeWriterAdapter` without changing `writer-engine.ts`.

### WriterMvpOutput (Phase 3A)

| Field | Type |
|-------|------|
| generatedText | string |
| sectionId | string |
| citationsUsed | string[] |
| claimsCovered | string[] |
| tokenUsage | { input, output, total } |
| elapsedTime | number (ms) |
| model | string |
| qualityStub | number |
| artifactId | string |

Plus: taskId, projectId, chapterNum, sectionTitle, wordCount, phase.

---

## 4. JSON Examples

### WriterInput

```json
{
  "taskId": "a874e9bb-0deb-47fb-87b3-fd20d705c0c9",
  "projectId": "bench",
  "sectionId": "sec-1-0",
  "chapterNum": 1,
  "writingPackageRef": "b133ea07-78c1-4fa8-9660-c24bc8341ead",
  "generationTaskRef": "a874e9bb-0deb-47fb-87b3-fd20d705c0c9",
  "targetModelSlot": "stub-claude/sonnet",
  "promptVersion": "writer-mvp@3A.1",
  "tokenBudgetCap": 8192,
  "expectedLengthWords": 3500,
  "phase": "2E"
}
```

### WriterOutput (WriterMvpOutput)

```json
{
  "generatedText": "В данном разделе «1.1 S1» рассматривается предмет исследования...",
  "sectionId": "sec-1-0",
  "citationsUsed": ["[1]"],
  "claimsCovered": ["c1a", "c1b"],
  "tokenUsage": { "input": 512, "output": 200, "total": 712 },
  "elapsedTime": 36,
  "model": "stub-claude/sonnet",
  "qualityStub": 85,
  "artifactId": "wart-1782920461533-1",
  "taskId": "a874e9bb-0deb-47fb-87b3-fd20d705c0c9",
  "projectId": "bench",
  "chapterNum": 1,
  "sectionTitle": "1.1 S1",
  "wordCount": 102,
  "phase": "3A"
}
```

---

## 5. Test Section Result (Benchmark)

Run: `cd backend && node node_modules/tsx/dist/cli.mjs scripts/v3-writer-mvp-benchmark.ts`

| Metric | Value |
|--------|-------|
| Section | 1.1 S1 (Chapter 1, first section) |
| Section ID | sec-1-0 |
| Word count | 102 |
| Quality stub | 85 |
| Tokens | 712 (512 in + 200 out) |
| Elapsed | ~36 ms |
| Model | stub-claude/sonnet |
| Provider | stub-claude via LLM Runtime interface |

Text follows Section Plan + Writing Package only; no cross-chapter merge.

---

## 6. Metrics

| Metric | Source |
|--------|--------|
| runs | Writer run count |
| totalInputTokens / totalOutputTokens | Accumulated |
| totalElapsedMs / avgElapsedMs | Per run |
| lastRunAt / lastSectionId | Last completion |
| model | stub-claude/sonnet |

---

## 7. API

| Method | Path |
|--------|------|
| POST | `/api/generate/v2/:id/writer/run` |
| GET | `/api/generate/v2/:id/writer/result` |
| GET | `/api/generate/v2/:id/writer/metrics` |

Optional body for run: `{ taskId?, sectionId? }` — default: first section task.

Health: `phase: "3A"`.

---

## 8. UI

**Route:** `/generate/v2/:id/writer` (`V2Writer.tsx`)

- Section + Writing Package preview
- Writer status
- Token usage, elapsed time, quality stub
- Generated text
- Metrics
- Link from Writer Platform

---

## 9. Regression Checklist V1

| Check | Status |
|-------|--------|
| V1 `/generate`, services/generation | ✅ |
| Research → Planning → Writing (2B) unchanged | ✅ |
| Generation Intelligence (2C) unchanged | ✅ |
| Execution Orchestrator (2D) unchanged | ✅ |
| Writer Platform (2E) unchanged | ✅ |
| LLM Runtime (2F) unchanged | ✅ |
| Workflow unchanged | ✅ |
| No Reviewer / RAG / Embeddings | ✅ |
| No real Claude API | ✅ |

---

## 10. Orchestrator Handoff

```json
{
  "taskId": "...",
  "artifactId": "wart-...",
  "sectionId": "sec-1-0",
  "ok": true,
  "wordCount": 102,
  "elapsedTime": 36
}
```

Execution Orchestrator (2D) **not modified** — handoff shape ready for future wiring.

---

**Stopped after Phase 3A. No Reviewer. No other agents.**
