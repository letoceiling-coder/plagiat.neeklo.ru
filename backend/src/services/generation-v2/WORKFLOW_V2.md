# V2 Workflow Engine

> **Freeze document.** No `runResearch()` / `runPlan()` / `runGenerate()`.

---

## 1. Concept

Workflow Engine executes a **Directed Acyclic Graph (DAG)** of **Nodes**. Each node:

- Has typed input/output (JSON Schema)
- Declares dependencies on other nodes
- Supports retry, timeout, rollback snapshot, resume from checkpoint
- Emits events to AI Event Bus
- Records metrics to AI Metrics

---

## 2. Core Abstractions

### 2.1 Workflow

```yaml
Workflow:
  id: vkr-generation-v2
  version: "2.0.0"
  entryNode: node.research.init
  terminalNodes: [node.export.finalize]
  checkpoints: [after.research, after.plan, after.writing]
  humanGates: [gate.plan.approve]
```

### 2.2 Node

```yaml
Node:
  id: string                    # e.g. node.research.build_card
  agentId: string | null        # null = pure code handler
  handler: string               # registry key for non-agent nodes
  dependsOn: string[]           # node ids
  inputFrom:                    # map output fields → input fields
    node.research.taxonomy: { domain, subdomain }
  outputSchema: $ref schemas/...
  retry:
    maxAttempts: 3
    backoff: exponential
    backoffBaseMs: 2000
  timeoutMs: 120000
  rollback:
    strategy: snapshot | compensate | none
    snapshotKey: research_card
  onFailure: abort | skip | retry_branch
  priority: 1-10
  costBudgetUsd: number | null
```

### 2.3 Workflow Instance

Per `projectId`:

```yaml
WorkflowInstance:
  projectId: uuid
  workflowId: vkr-generation-v2
  workflowVersion: "2.0.0"
  state: WorkflowState
  currentNodes: string[]        # parallel-ready frontier
  completedNodes: Record<nodeId, NodeResult>
  failedNodes: Record<nodeId, FailureRecord>
  checkpoints: Record<name, CheckpointBlob>
  rollbackStack: RollbackFrame[]
  startedAt: datetime
  updatedAt: datetime
```

### 2.4 NodeResult

```yaml
NodeResult:
  nodeId: string
  status: success | failed | skipped | rolled_back
  output: object
  metrics: { tokens, latencyMs, costUsd, retries }
  agentInvocations: AgentInvocationRef[]
  startedAt / finishedAt
```

---

## 3. Operations

### 3.1 Execute

```
WorkflowEngine.run(projectId, fromCheckpoint?)
  → load WorkflowInstance
  → resolve ready nodes (all dependsOn satisfied)
  → run parallel batch (respect priority + cost budget)
  → persist NodeResult + checkpoint if configured
  → publish events
  → repeat until terminal or human gate
```

### 3.2 Retry

- **Node-level:** retry policy on agent/ handler failure
- **Branch-level:** re-run subgraph from checkpoint (e.g. re-verify sources)
- **Workflow-level:** user-triggered `POST /v2/:id/retry` from last checkpoint

### 3.3 Resume

After worker crash:

1. Load `WorkflowInstance` from DB
2. Find last consistent checkpoint
3. Mark in-flight nodes as `pending_retry`
4. Re-enqueue workflow job with `resumeFrom: checkpointName`

V1 pattern mirrored: section-level resume in writing subgraph.

### 3.4 Rollback

| Strategy | When | Action |
|----------|------|--------|
| `snapshot` | Before destructive transform | Restore JSON blob from checkpoint |
| `compensate` | After side effect | Run compensate handler (delete figures, revert section) |
| `none` | Read-only nodes | Log only |

Rollback frames stored in `rollbackStack`; max depth 5.

---

## 4. Workflow DAG (top level)

```mermaid
flowchart TD
  INIT[node.research.init]
  TAX[node.research.taxonomy]
  CARD[node.research.build_card]
  ONTO[node.research.ontology]
  CONC[node.research.concept_graph]
  SGR[node.research.search_graph]
  SPL[node.research.search_plan]
  DISC[node.research.source_discovery]
  VER[node.research.source_verify]
  KBUILD[node.knowledge.build_store]

  OPL[node.plan.outline_planner]
  OPC[node.plan.outline_critic]
  OPR[node.plan.outline_revision]
  OPV[node.plan.outline_validator]
  CPL[node.plan.chapter_planner]
  CPS[node.plan.chapter_sync]

  GATE{gate.plan.approve}

  WSUB[node.write.subgraph]
  FCE[node.fact.claim_engine]
  EDG[node.edit.subgraph]
  TERM[node.terminology.enforce]
  CONS[node.consistency.check]

  EXPSUB[node.experiment.subgraph]
  STASUB[node.statistics.subgraph]
  FIG[node.figures.build]

  QG[node.quality.rule_engine]
  AP[node.ap.check]
  EXP[node.export.subgraph]
  FIN[node.export.finalize]

  INIT --> TAX --> CARD
  CARD --> ONTO --> CONC --> SGR --> SPL --> DISC --> VER --> KBUILD
  KBUILD --> OPL --> OPC --> OPR --> OPV --> CPL --> CPS --> GATE
  GATE -->|approved| WSUB
  WSUB --> FCE --> EDG --> TERM --> CONS
  CONS --> EXPSUB
  CONS --> STASUB
  EXPSUB --> FIG
  STASUB --> FIG
  FIG --> QG --> AP --> EXP --> FIN
```

---

## 5. Subgraphs

### 5.1 Writing Subgraph (`node.write.subgraph`)

```mermaid
flowchart LR
  MEM[load memory layers]
  RP[retriever planner]
  HY[hybrid search]
  RR[rerank]
  W[writer agent]
  RV[reviewer agent]
  ED[editor agent]
  VF[verifier agent]
  AP[approve handler]
  UPM[update memory]

  MEM --> RP --> HY --> RR --> W --> RV --> ED --> VF --> AP --> UPM
```

One iteration per section; loop controlled by Workflow Engine foreach `sectionId`.

### 5.2 Experiment Subgraph

Independent pipeline — see [PIPELINE_V2.md](./PIPELINE_V2.md#experiment-pipeline).

### 5.3 Statistics Subgraph

Independent pipeline — see [PIPELINE_V2.md](./PIPELINE_V2.md#statistics-pipeline).

### 5.4 Export Subgraph

```mermaid
flowchart LR
  WORD[word engine base]
  REF[references]
  BM[bookmarks]
  TOC[toc fields]
  XR[cross refs]
  FL[fields]
  SAN[sanitize]
  PDF[pdf]
  PRE[preview]
```

---

## 6. Workflow State Machine

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> researching: workflow.start
  researching --> research_failed: node.fail.critical
  researching --> plan_ready: checkpoint.after.research
  plan_ready --> planning: auto
  planning --> plan_ready: revision.loop
  plan_ready --> awaiting_approval: plan.validated
  awaiting_approval --> confirmed: gate.plan.approve
  awaiting_approval --> planning: user.edit_plan
  confirmed --> writing: workflow.resume
  writing --> fact_checking: write.subgraph.done
  fact_checking --> editing: claim.engine.done
  editing --> terminology: edit.subgraph.done
  terminology --> consistency: term.done
  consistency --> experiment: needs.experiment
  consistency --> statistics: skip.experiment
  experiment --> statistics: exp.done
  statistics --> figures: stats.done
  figures --> quality_gate: fig.done
  quality_gate --> quality_failed: hard.rules.fail
  quality_gate --> ap_check: rules.pass
  quality_failed --> editing: auto.fix.partial
  ap_check --> exporting: ap.pass
  ap_check --> editing: ap.fail.retry
  exporting --> done: export.finalize
  research_failed --> [*]
  quality_failed --> error: max.retries
  done --> [*]
  error --> [*]
```

### State persistence

| State | Checkpoint | User visible |
|-------|------------|--------------|
| `researching` | after each research node batch | progress 5–25% |
| `plan_ready` / `awaiting_approval` | full plan + research card | plan UI |
| `writing` | per section | progress 30–75% |
| `quality_gate` | quality report | optional detail API |
| `done` | artifacts in storage | download |

---

## 7. Human Gates

| Gate ID | Trigger | API | Timeout |
|---------|---------|-----|---------|
| `gate.plan.approve` | plan_ready | `POST /v2/:id/confirm` | none (7d TTL project) |
| `gate.research.edit` | optional | `PUT /v2/:id/research-card` | optional |

Workflow pauses at gate; worker releases lock; resume on API call.

---

## 8. Parallelism Rules

| Batch | Parallel nodes | Max concurrency |
|-------|----------------|-----------------|
| Source discovery passes | pass 1–5 sequential inside DISC | 3 providers parallel per pass |
| Source verify | per candidate | 5 concurrent |
| Chapter planner | per chapter | 3 |
| Section writing | **sequential** (memory order) | 1 |
| Quality rules | independent rules | 10 |

---

## 9. Integration with BullMQ

```
Job: workflow.execute
Payload: { projectId, workflowVersion, resumeFrom?, targetNode? }

Worker:
  1. WorkflowEngine.run(...)
  2. If paused (human gate) → complete job OK
  3. If partial (timeout budget) → re-enqueue with resumeFrom checkpoint
  4. If failed critical → UnrecoverableError
```

**Separate queue:** `vkr-generation-v2` — V1 queue untouched.

---

## 10. Events Emitted

See [PIPELINE_V2.md](./PIPELINE_V2.md#ai-event-bus) for full catalog.

Every node completion → `NodeCompleted` with `{ nodeId, projectId, durationMs }`.
