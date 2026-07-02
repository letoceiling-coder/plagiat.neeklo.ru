# V2 Pipeline Specification

> Workflow-driven stages. See [WORKFLOW_V2.md](./WORKFLOW_V2.md) for engine mechanics.

---

## 1. End-to-End Sequence Diagram

```mermaid
sequenceDiagram
  actor User
  participant API as API V2
  participant WF as Workflow Engine
  participant EB as Event Bus
  participant KS as Knowledge Store
  participant MEM as Memory
  participant EXP as Export

  User->>API: POST /start {topic}
  API->>WF: enqueue workflow
  WF->>WF: research subgraph
  WF->>EB: ResearchCompleted
  WF->>KS: ingest sources
  WF->>EB: SourcesReady
  WF->>WF: plan subgraph (planner chain)
  WF->>EB: PlanReady
  WF-->>User: SSE plan_ready
  User->>API: POST /confirm
  API->>WF: resume workflow
  loop each section
    WF->>MEM: load layers
    WF->>KS: retrieve + rerank
    WF->>WF: writer chain
    WF->>EB: ChapterFinished (per chapter)
  end
  WF->>WF: claim engine
  alt claim failures
    WF->>EB: FactFailed
    WF->>WF: editor retry branch
  end
  WF->>WF: experiment pipeline (optional)
  WF->>WF: statistics pipeline (optional)
  WF->>WF: rule engine
  WF->>EB: QualityPassed
  WF->>EXP: export subgraph
  WF->>EB: ExportFinished
  WF-->>User: SSE done
```

---

## 2. Research Card V2 (extended schema)

```yaml
ResearchCardV2:
  # Taxonomy
  domain: string
  subdomain: string
  academicField: string           # e.g. "Экономика"
  speciality: string              # e.g. "Менеджмент"
  specialization: string          # e.g. "Управление IT-сервисами"

  # Object of study
  object: string | null
  subject: string

  # Research design
  goal: string
  tasks: string[]
  methods: string[]
  researchType: theoretical | empirical | mixed | engineering | legal
  researchQuestions: string[]
  hypothesis: string | null
  novelty: string
  practicalValue: string
  limitations: string[]
  expectedResults: string[]

  # Scope
  practicalPart: string
  experimentType: none | survey | case_study | prototype | ab_test | expert_review | mixed

  # Vocabulary
  keyConcepts: string[]
  keywords: string[]
  technologies: string[]
  requiredStandards: string[]     # GOST, ISO, ITIL, etc.
  requiredLaws: string[]

  # Meta
  legalBase: string[]
  expectedStructure: string
  confidence: Record<field, number>
  version: number
  approvedAt: datetime | null
```

Built by `agent.research.card_builder` + validated by `agent.research.card_validator` + rule handler.

---

## 3. Topic Expansion (three layers)

### 3.1 Ontology

Hierarchical domain taxonomy:

```
Academic Field → Speciality → Specialization → Core Concepts
```

Output: `OntologyTree` — stable academic classification, links to `requiredStandards` / `requiredLaws`.

### 3.2 Concept Graph

Semantic network of concepts for the **specific topic**:

```
HelpDesk → Service Desk → ITSM → Incident → Ticket → SLA → ...
```

Nodes: `{ id, label, category, depth, parentId, aliases[] }`  
Edges: `is_a | part_of | related_to | implements`

### 3.3 Search Graph

Query-oriented projection of Concept Graph:

```
Each node → 1..N search queries (RU + EN)
Edges → query expansion paths
Priority weights for Search Planner
```

**Ontology** = what field; **Concept Graph** = what ideas; **Search Graph** = how to find literature.

---

## 4. Search Planner

Builds **SearchPlan** with multiple passes:

```yaml
SearchPlan:
  passes:
    - id: pass_general
      priority: 1
      queries: ["{{topic}}", "{{topic}} Россия"]
      providers: [openalex-ru, crossref-ru, cyberleninka]
      limit: 40
    - id: pass_concepts
      priority: 2
      queriesFrom: concept_graph.nodes[keyConcepts]
      limit: 30
    - id: pass_subtopics
      priority: 3
      queriesFrom: concept_graph.leaves
      limit: 25
    - id: pass_technologies
      priority: 4
      queriesFrom: research_card.technologies
      limit: 20
    - id: pass_company
      priority: 5
      queriesFrom: research_card.object
      providers: [neeklo, domain-sites]
      limit: 15
  stopConditions:
    minVerifiedSources: 40
    minCompositeScore: 55
    maxPasses: 5
```

Execution: `handler.source.discovery` — reuses V1 providers, no rewrite.

---

## 5. Source Verification V2

Extends V1 `verifyRealSource` + `verifyCandidateStrict`:

```yaml
SourceVerificationV2:
  status: verified | rejected
  verifyMethod: string
  doiConfidence: 0-1          # DOI resolve + title match
  retracted: boolean
  retractionSource: string | null
  isbnValid: boolean | null
  language: string            # ISO 639-1
  country: string             # publisher country heuristic
  citationCount: number | null # OpenAlex cited_by_count
  journalQuality:
    tier: vak | scopus | wos | rsci | unknown | predatory
    score: 0-100
  publisherScore: 0-100       # reputation lookup + heuristics
  authorScore: 0-100          # h-index proxy, affiliation if available
  sourceScore: 0-100            # weighted composite
  scoreBreakdown: object
```

### Composite SourceScore weights

| Factor | Weight |
|--------|--------|
| doiConfidence | 15% |
| excerpt quality | 15% |
| topic relevance | 20% |
| journalQuality | 15% |
| publisherScore | 10% |
| authorScore | 10% |
| citationCount (normalized) | 10% |
| recency (year) | 5% |

Reject if: `retracted`, `sourceScore < 40`, relevance < 4 (V1 scale), blocked URL.

---

## 6. Planner Chain

```mermaid
flowchart LR
  P[Planner Agent] --> C[Critic Agent]
  C -->|issues| R[Revision Agent]
  R --> C
  C -->|ok| RV[Reviewer Agent]
  RV --> V[Validator Handler]
  V --> A[Approve Handler]
```

| Stage | Max iterations | Exit |
|-------|----------------|------|
| Planner → Critic → Revision | 3 | Critic ok |
| Reviewer | 1 | approved |
| Validator | 1 | compliance rules pass |
| Approve | — | write outline to DB + checkpoint |

Same chain for **outline**; **chapter plans** use Planner → Critic → Validator (no separate reviewer).

---

## 7. Chapter Planner V2

```yaml
ChapterPlanV2:
  chapterNum: number
  title: string
  goal: string
  expectedOutcome: string
  expectedClaims: string[]        # claims chapter must establish
  expectedEvidence: string[]      # types of evidence needed
  expectedSources: uuid[]         # assigned source IDs from Knowledge Store
  expectedTables: TableSpec[]
  expectedFigures: FigureSpec[]
  expectedTerminology: string[]   # terms that must appear consistently
  expectedResults: string[]       # measurable/verifiable outcomes
  experimentSection: boolean
  retrievalQuery: string
  constraints: string[]
  targetWords: number
  status: draft | approved
```

---

## 8. Memory Layers

| Layer | Scope | Content | Updated when |
|-------|-------|---------|--------------|
| **Global Memory** | Platform | Domain templates, GOST rules, ontology seeds | Admin release |
| **Research Memory** | Project / research phase | Research Card, concept graph, search results summary | Research subgraph |
| **Project Memory** | Project | Rolling doc summary, glossary, object facts, open issues | After each section |
| **Chapter Memory** | Chapter | Chapter goal, claims so far, chapter terminology | After each section in chapter |
| **Section Memory** | Section | Section draft, local claims, figure refs | During writer chain |
| **Session Memory** | API session | User edits, UI state, adopt token | Frontend/API |

```yaml
ProjectMemory:
  rollingSummary: string        # max 3000 tokens, compressed
  glossary: Record<term, definition>
  introducedConcepts: string[]
  objectFacts: Record<key, value>
  establishedClaims: uuid[]       # claim IDs
  crossReferences: CrossRef[]
  openIssues: string[]
  chapterSummaries: Record<number, string>
```

Writer context = Research Memory + Project Memory + Chapter Memory + Section Memory + retrieved evidence.

---

## 9. Retrieval Pipeline

```mermaid
flowchart TD
  RP[Retriever Planner Agent]
  Q[Build query from ChapterPlan]
  BM[BM25 / FTS]
  VEC[Vector search]
  MERGE[Hybrid merge RRF]
  RER[Reranker Agent]
  ER[Evidence Ranking]
  OUT[Top-K evidence packs]

  RP --> Q --> BM & VEC --> MERGE --> RER --> ER --> OUT
```

### Retriever Planner

Input: `ChapterPlanV2`, `ProjectMemory`  
Output: `{ primaryQuery, subQueries[], filters, topK, minScore }`

### Evidence Ranking

Score = `0.4*semantic + 0.3*lexical + 0.2*sourceScore + 0.1*recency`

Output packs: `{ chunkId, sourceId, excerpt, citationLabel, score }`

---

## 10. Writer Chain

Per section:

| Step | Agent/Handler | Output |
|------|---------------|--------|
| 1 Writer | `agent.section.writer` | draft text + figures JSON |
| 2 Reviewer | `agent.section.reviewer` | issues list |
| 3 Editor | `agent.section.editor` | revised text |
| 4 Verifier | `agent.section.verifier` + claim extract | claim flags |
| 5 Approve | handler | persist section, update memory |

Max 2 editor loops if reviewer not satisfied.

---

## 11. Claim Engine

```mermaid
flowchart TD
  EX[Extract claims from text]
  MATCH[Match to Knowledge Store]
  EVD[Attach evidence]
  CONF[Compute confidence]
  CIT[Generate citation]
  STAT[Set status]
  ACT{confidence >= threshold?}

  EX --> MATCH --> EVD --> CONF --> CIT --> STAT --> ACT
  ACT -->|yes| VERIFIED
  ACT -->|no| REWRITE[Editor branch] --> EX
  ACT -->|no retry left| REMOVED
```

```yaml
ClaimRecord:
  id, sectionId, text, type
  sourceId, evidenceId
  confidence: 0-1
  citation: string              # GOST in-text
  status: verified | unsupported | rewritten | removed
  auditTrail: AuditEntry[]
```

Threshold: `GEN_V2_CLAIM_MIN_CONFIDENCE=0.6` (DECISIONS).

---

## 12. Quality — Rule Engine

Not a function list — a **registry**:

```yaml
Rule:
  id: string
  category: structure | research | sources | claims | terminology | consistency | figures | experiment | statistics | ap | docx | encoding
  severity: error | warning | info
  check: RuleCheck              # code reference at impl
  autoFix: RuleFix | null
  retry:
    maxAttempts: number
    workflowBranch: string | null
  enabled: boolean
  version: string
```

### Rule Engine flow

```
1. Load Rule Registry (200+ rules, versioned)
2. Run checks parallel by category
3. Collect failures
4. For each autoFixable → apply fix → re-run affected rules
5. Retry up to maxAttempts
6. Emit QualityPassed | QualityFailed event
7. Hard errors → block export
```

V1 `buildQualityReport` checks imported as `rules/v1-bridge/*.yaml`.

---

## 13. Experiment Pipeline (separate)

**Trigger:** `research_card.experimentType != none`

```mermaid
flowchart LR
  D[Design Agent] --> P[Protocol Agent]
  P --> H[Hypothesis Linker]
  H --> S[Sample Spec Builder]
  S --> M[Methodology Writer]
  M --> R[Results Structure]
  R --> KS[Store in Knowledge Graph]
```

Outputs (structured JSON, not prose in writer):

- `ExperimentDesign`
- `ExperimentProtocol`
- `SampleSpec`
- `MethodologySection`
- `ResultsFramework` (empty slots for statistics pipeline)

Writer **reads** artifacts; Experiment Pipeline **owns** methodology.

---

## 14. Statistics Pipeline (separate)

**Trigger:** experiment pipeline done OR empirical chapters require data

```mermaid
flowchart LR
  IN[Input: sample spec / CSV / structured data]
  VAL[Validate data schema]
  CALC[Compute: descriptive, frequencies, correlations]
  TAB[Generate table specs]
  CHT[Generate chart specs]
  INT[Interpret Agent]
  KS[Store claims + evidence in Knowledge Store]
```

Uses computation library (implementation phase: `simple-statistics` or similar).

**No LLM-invented numbers** — LLM only interprets computed outputs.

---

## 15. Export Pipeline

| Module | Responsibility |
|--------|----------------|
| **Word Engine** | Base document assembly (V1 synergy-docx adapter) |
| **References** | GOST bibliography, citation fields |
| **Bookmarks** | Section, table, figure anchors |
| **TOC** | Word TOC field codes (not fake page hints) |
| **CrossRefs** | Ref to tables/figures/sections |
| **Fields** | Page numbers, date, metadata |
| **Finalize** | Sanitize, mojibake guard, storage, PDF, preview |

Phase 1 export may use V1 Word Engine; Phase 2 enables TOC/CrossRefs modules.

---

## 16. AI Event Bus

Transport: Redis Pub/Sub + persist to `GenerationV2Event` table.

| Event | Payload | Subscribers |
|-------|---------|-------------|
| `ResearchCompleted` | `{ projectId, cardVersion, conceptCount }` | SSE, metrics |
| `SourcesReady` | `{ projectId, verifiedCount, avgSourceScore }` | SSE, knowledge |
| `PlanReady` | `{ projectId, outlineVersion }` | SSE, API gate |
| `ChapterFinished` | `{ projectId, chapterNum, sectionIds[] }` | SSE, memory |
| `SectionWritten` | `{ projectId, sectionId, wordCount }` | metrics |
| `FactFailed` | `{ projectId, claimId, confidence, sectionId }` | workflow branch |
| `QualityPassed` | `{ projectId, reportSummary }` | SSE |
| `QualityFailed` | `{ projectId, failedRules[] }` | workflow branch |
| `ExportFinished` | `{ projectId, docxUrl, pdfUrl }` | SSE, notify |
| `NodeCompleted` | `{ projectId, nodeId, durationMs }` | metrics |
| `WorkflowPaused` | `{ projectId, gateId }` | SSE |
| `WorkflowError` | `{ projectId, nodeId, error }` | SSE, alert |

SSE maps events → UI progress labels.

---

## 17. AI Metrics

Collected per agent invocation and workflow node:

```yaml
MetricsRecord:
  projectId, workflowInstanceId, nodeId, agentId
  modelId, promptId, promptVersion
  tokens: { input, output, total }
  latencyMs: number
  retries: number
  costUsd: number
  error: string | null
  quality:
    schemaValid: boolean
    claimConfidenceAvg: number | null
    rulePassRate: number | null
```

Aggregates:

- Per project dashboard
- Per agent p50/p95 latency
- Daily cost by purpose
- Error rate by model

Stored: `GenerationV2Metrics` + optional export to admin stats API.

---

## 18. Terminology & Consistency

**Terminology** (post-writing):

1. Build glossary from Research Card + Project Memory
2. Scan all sections for term variants
3. `agent.terminology.enforcer` aligns to glossary
4. Rule engine rules: `term.*`

**Consistency** (cross-document):

| Check | Method |
|-------|--------|
| Goal ↔ tasks ↔ conclusion | Rule + LLM |
| Object/subject stable | Rule |
| Chapter goals ↔ content | LLM consistency agent |
| Tables/figures referenced in text | Rule |
| Experiment ↔ statistics alignment | Rule |
| Research questions answered | LLM |

---

## 19. AP Integration

After Rule Engine pass:

- `handler.ap.check` — V1 adapter
- V2 policy: **block export** if below `target_uniqueness` after max rewrite iterations
- Metrics recorded; event `ApCheckCompleted`

See [DECISIONS.md](./DECISIONS.md).
