# V2 API Specification

> **Freeze:** contract only. V1 `/api/generate/*` unchanged.

Base path: **`/api/generate/v2`**

Auth: same session cookie as V1 (`gen_session`). Optional admin routes separate.

---

## 1. Overview

| Concern | Mechanism |
|---------|-----------|
| Progress | SSE `/events` |
| Long jobs | BullMQ workflow job |
| Human gate | `POST /confirm` |
| Downloads | Same storage pattern as V1 |

---

## 2. Endpoints

### 2.1 Start

```
POST /api/generate/v2/start
Body: { topic: string, workType: "vkr" }
Response 201: { id: string, status: "draft", pipelineVersion: "2.0.0" }
Side effect: create GenerationV2Project, enqueue workflow
Rate limit: same as V1 (env.genStartRateLimit)
```

### 2.2 Projects list

```
GET /api/generate/v2/projects?ids=...&all=1
Response: { items: ProjectListItemV2[] }
```

`ProjectListItemV2` extends V1 fields:

```typescript
{
  id, topic, status, progress, scoreAp,
  pipelineVersion: "2.0.0",
  hasDocx, hasPdf,
  researchCardReady: boolean,
  planReady: boolean,
  usage, timing,
  qualityPassed: boolean | null,
  createdAt, updatedAt
}
```

### 2.3 Project status

```
GET /api/generate/v2/:id
Response: ProjectDetailV2
```

Additional fields vs V1:

```typescript
{
  ...ProjectDetail,
  pipelineVersion,
  workflowState: string,
  researchCardVersion: number | null,
  outlineVersion: number | null,
  eventCursor: string | null,   // last event id for SSE resume
  metricsSummary: { totalTokens, totalCostUsd, totalLatencyMs }
}
```

### 2.4 Research Card

```
GET /api/generate/v2/:id/research-card
Response: {
  card: ResearchCardV2,
  ontology: OntologyTree,
  conceptGraph: ConceptGraph,
  searchGraph: SearchGraph,
  status: "building" | "ready" | "approved",
  sourcesPreview: { count, avgScore }
}

PUT /api/generate/v2/:id/research-card
Body: { card?: Partial<ResearchCardV2> }
Allowed when: status in (plan_ready, awaiting_approval) and before confirm
Response: { ok: true, version: number }
```

### 2.5 Plan

```
GET /api/generate/v2/:id/plan
Response: {
  outline: VkrOutline,
  chapterPlans: ChapterPlanV2[],
  sources: SourceSummaryV2[],
  researchCardSummary: { goal, object, researchQuestions },
  minSources, hardMinSources,
  status, progress, topic,
  plannerMeta: { revisions, criticIssuesResolved }
}

PUT /api/generate/v2/:id/plan
Body: { outline?: VkrOutline, chapterPlans?: ChapterPlanV2[] }
Allowed when: plan_ready | awaiting_approval

POST /api/generate/v2/:id/confirm
Response: { ok: true, status: "confirmed" }
Preconditions: plan_ready, min sources, research card complete
Side effect: workflow resume past gate.plan.approve
```

### 2.6 Quality report

```
GET /api/generate/v2/:id/quality
Response: {
  passed: boolean,
  ruleVersion: string,
  errors: QualityIssue[],
  warnings: QualityIssue[],
  autoFixesApplied: number,
  generatedAt: string
}
```

Available after `quality_gate` state or when done.

### 2.7 Knowledge subgraph (optional debug)

```
GET /api/generate/v2/:id/knowledge?chapter=2&limit=50
Response: { nodes, edges, claims[] }
Auth: admin or project owner
```

### 2.8 Events (SSE)

```
GET /api/generate/v2/:id/events?cursor=
Content-Type: text/event-stream

data: {
  id, status, progress, workflowState,
  lastEvent: { type, payload, at },
  scoreAp, errorText,
  hasDocx, hasPdf,
  usage, timing
}
```

Event types mirror [PIPELINE_V2.md Event Bus](./PIPELINE_V2.md#16-ai-event-bus).

Poll interval: 2s (same as V1) + push from Redis for lower latency (implementation option).

### 2.9 Preview & Download

```
GET /api/generate/v2/:id/preview        → HTML
GET /api/generate/v2/:id/download/docx  → file
GET /api/generate/v2/:id/download/pdf   → file
```

Same headers as V1.

### 2.10 Adopt & Retry

```
POST /api/generate/v2/:id/adopt         → bind session cookie
POST /api/generate/v2/:id/retry         → resume from last checkpoint
Body: { fromCheckpoint?: string, targetNode?: string }
```

### 2.11 Stats

```
GET /api/generate/v2/stats/today
Response: { count: number }   // V2 projects only
```

---

## 3. Status Values (API exposure)

| status | UI step |
|--------|---------|
| draft | Starting |
| researching | Research & sources |
| plan_ready | Review plan |
| awaiting_approval | Confirm |
| confirmed | Queued |
| writing | Writing |
| fact_checking | Fact check |
| editing | Editing |
| terminology | Terminology |
| consistency | Consistency |
| experiment | Experiment |
| statistics | Statistics |
| figures | Figures |
| quality_gate | Quality |
| ap_check | Antiplagiat |
| exporting | Export |
| done | Download |
| error | Error |

---

## 4. Error Contract

```json
{
  "error": "Human readable message",
  "code": "INSUFFICIENT_SOURCES | QUALITY_GATE | WORKFLOW_STUCK | ...",
  "details": { "projectId", "nodeId?", "ruleId?" }
}
```

Non-retryable errors return workflow `error` state (same as V1 insufficient sources).

---

## 5. V1 Parity Matrix

| V1 endpoint | V2 equivalent |
|-------------|---------------|
| POST /start | POST /v2/start |
| GET /:id | GET /v2/:id |
| GET /:id/plan | GET /v2/:id/plan (+ chapter plans) |
| PUT /:id/plan | PUT /v2/:id/plan |
| POST /:id/confirm | POST /v2/:id/confirm |
| GET /:id/events | GET /v2/:id/events |
| GET /:id/preview | GET /v2/:id/preview |
| GET /:id/download/* | GET /v2/:id/download/* |
| GET /projects | GET /v2/projects |
| POST /:id/adopt | POST /v2/:id/adopt |

**New in V2 only:** research-card, quality, knowledge, retry.

---

## 6. Frontend Routes

| Route | Page component |
|-------|----------------|
| `/generate/v2` | GenerateV2Landing |
| `/generate/v2/:id/research` | ResearchCardReview |
| `/generate/v2/:id/plan` | PlanV2Review |
| `/generate/v2/:id/progress` | GenerationV2Progress |
| `/generate/v2/works` | GenerationV2List |

Reuse: `PublicLayout`, shared components from `components/generate/*` (to be extracted without modifying V1 pages).

Client: `lib/generate-v2-api.ts` — baseURL `/api/generate/v2`.

---

## 7. Webhook Extension (future)

```
POST /api/generate/v2/:id/webhooks
```

For enterprise integrations — out of scope Phase 1.
