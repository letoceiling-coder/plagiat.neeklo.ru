# Phase 2F — LLM Runtime & Provider Platform Audit

> **Status:** Complete. Infrastructure only — **no LLM API calls, no text generation, no Writer**.  
> **Rule:** V1 and phases 0–2E unchanged; all providers are STUB.

---

## 1. Summary

Implemented **LLM Runtime & Provider Platform**:

| Component | Path |
|-----------|------|
| Provider Interface | `llm-runtime/provider-interface.ts` |
| Stub Providers | `llm-runtime/providers/stub-providers.ts` |
| Provider Registry / Factory / Manager | `provider-registry.ts`, `provider-factory.ts`, `provider-manager.ts` |
| Model Registry / Catalog | `model-registry.ts` |
| Capability Registry | `capability-registry.ts` |
| Context Loader | `context-loader.ts` |
| Request Builder | `request-builder.ts` |
| Response Parser | `response-parser.ts` |
| Streaming Interface | `streaming-interface.ts` |
| Tool Call Interface | `tool-call-interface.ts` |
| Rate Limiter / Quota / Cost / Usage | `rate-limiter.ts`, `quota-manager.ts`, `cost-tracker.ts`, `usage-tracker.ts` |
| Timeout / Retry / Circuit / Fallback | `timeout-manager.ts`, `retry-manager.ts`, `circuit-breaker.ts`, `fallback-manager.ts` |
| Token Counter | `token-counter.ts` |
| Metrics / Health / Events / Session | `provider-metrics.ts`, `provider-health.ts`, `provider-events.ts`, `provider-session.ts` |
| Configuration / Validation | `provider-configuration.ts`, `provider-validation.ts` |
| Handler + API | `llm-runtime-handler.ts` |

**NOT implemented:** Writer, Text Generation, Chunking, Embeddings, Vector DB, Retriever, RAG, Review Chain, real Claude/Gemini/OpenAI/DeepSeek APIs.

---

## 2. Runtime Diagram

```mermaid
flowchart TB
  subgraph Input
    WI[WriterInput]
    GT[GenerationTask]
    WP[WritingPackage]
  end

  subgraph Runtime
    CL[Context Loader]
    RB[Request Builder]
    PM[Provider Manager]
    FB[Fallback Manager]
    RL[Rate Limiter]
    CB[Circuit Breaker]
    TM[Timeout Manager]
    RM[Retry Manager]
    QT[Quota / Cost Tracker]
  end

  subgraph Providers STUB
    P1[stub-claude]
    P2[stub-openai]
    P3[stub-gemini]
    P4[stub-deepseek]
  end

  subgraph Output
    RP[Response Parser]
    SR[StubResponse content=null]
  end

  WI --> CL
  GT --> CL
  WP --> CL
  CL --> RB
  RB --> LLMRequest
  LLMRequest --> PM
  PM --> RL
  PM --> CB
  PM --> QT
  PM --> TM
  PM --> FB
  FB --> P1 & P2 & P3 & P4
  P1 & P2 & P3 & P4 --> SR
  SR --> RP
```

---

## 3. Provider Registry

| ID | Label | Priority | Status |
|----|-------|----------|--------|
| stub-claude | Stub Claude | 1 | stub |
| stub-openai | Stub OpenAI | 2 | stub |
| stub-gemini | Stub Gemini | 3 | stub |
| stub-deepseek | Stub DeepSeek | 4 | stub |

**Interface methods (all STUB):** `connect()`, `health()`, `estimate()`, `execute()`, `cancel()`, `stream()`, `close()`

---

## 4. Model Registry

| Model ID | Provider | Max Context | Streaming | Tools | JSON | Vision | Reasoning |
|----------|----------|-------------|-----------|-------|------|--------|-----------|
| stub-claude/sonnet | stub-claude | 200k | ✓ | ✓ | ✓ | ✗ | ✓ |
| stub-openai/gpt | stub-openai | 128k | ✓ | ✓ | ✓ | ✓ | ✓ |
| stub-gemini/pro | stub-gemini | 1M | ✓ | ✓ | ✓ | ✓ | ✗ |
| stub-deepseek/chat | stub-deepseek | 64k | ✓ | ✗ | ✓ | ✗ | ✓ |

---

## 5. Capability Matrix

| Capability | Models |
|------------|--------|
| writing | claude, openai, gemini, deepseek |
| reasoning | claude, openai, deepseek |
| coding | openai, deepseek |
| summarization | gemini |
| extraction | — |
| fact_checking | — |
| vision | openai, gemini |
| long_context | claude, gemini |
| json | claude, openai, gemini, deepseek |
| streaming | all |
| tools | claude, openai, gemini |

---

## 6. Metrics

| Metric | Description |
|--------|-------------|
| totalRequests | Stub execute count |
| successfulRequests / failedRequests | Outcome split |
| fallbackCount | Fallback chain activations |
| avgLatencyMs | Mean stub latency |
| totalCostUsd | Estimated cost tracked |
| totalTokens | Stub token usage |
| rateLimitedCount | Rate limit hits |
| byProvider | Per-provider breakdown |

Benchmark sample: latency ~20ms, content `null`, chain `stub-claude`.

---

## 7. UI

**Route:** `/generate/v2/runtime` (`V2Runtime.tsx`)

- Provider Registry
- Model Registry
- Capability Matrix
- Health & Metrics
- Stub Test button
- Link from Writer Platform

---

## 8. API (STUB only)

| Method | Path |
|--------|------|
| GET | `/api/generate/v2/runtime` |
| GET | `/api/generate/v2/runtime/providers` |
| GET | `/api/generate/v2/runtime/models` |
| GET | `/api/generate/v2/runtime/health` |
| GET | `/api/generate/v2/runtime/metrics` |
| POST | `/api/generate/v2/runtime/test` |
| GET | `/api/generate/v2/runtime/capabilities` (bonus) |

Health: `phase: "2F"`.

---

## 9. Regression Checklist V1

| Check | Status |
|-------|--------|
| V1 generation unchanged | ✅ |
| Phases 0–2E unchanged | ✅ |
| Writer Platform unchanged | ✅ |
| Workflow unchanged | ✅ |
| No real LLM API calls | ✅ |
| No text generation | ✅ |
| No Writer implementation | ✅ |

---

## 10. New Files

```
backend/src/services/generation-v2/shared/types/llm-runtime.types.ts
backend/src/services/generation-v2/llm-runtime/ (28 modules)
backend/scripts/v2-llm-runtime-benchmark.ts
frontend/src/pages/generate-v2/V2Runtime.tsx
deploy/PHASE2F_V2_AUDIT.md
```

**Modified:** `generate-v2.routes.ts`, `generate-v2-api.ts`, `App.tsx`, `V2WriterPlatform.tsx`

**Prisma:** none

---

## 11. Benchmark

`cd backend && node node_modules/tsx/dist/cli.mjs scripts/v2-llm-runtime-benchmark.ts`

| Metric | Sample |
|--------|--------|
| Providers | 4 |
| Models | 4 |
| Capabilities | 11 |
| Test OK | true |
| Content | null |
| LLM enabled | false |

---

**Stopped after Phase 2F. No Writer. No real LLM. No text generation.**
