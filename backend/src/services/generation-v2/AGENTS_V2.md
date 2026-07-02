# V2 Agent Registry

> Each LLM task = registered agent. Workflow nodes reference `agentId`.

---

## 1. Agent Definition Schema

```yaml
Agent:
  id: string                    # kebab-case, globally unique
  role: string                  # human-readable role name
  purpose: AgentPurpose         # enum — routes model + metrics bucket
  model:                          # default; overridden by Model Router
    profile: string             # e.g. fast | balanced | reasoning | embed
  temperature: number
  maxTokens: number
  timeoutMs: number
  retry:
    maxAttempts: number
    retryOn: [timeout, rate_limit, invalid_schema, empty_output]
  cost:
    priority: 1-10              # higher = prefer cheaper model when ambiguous
    maxCostUsdPerCall: number | null
  inputSchema: JSONSchema
  outputSchema: JSONSchema
  promptRef:                      # Prompt Registry
    id: string
    version: string             # semver pinned or "latest"
  fallback:
    agentId: string | null      # downgrade agent
    promptVersion: string | null
  tags: string[]
  enabled: boolean
```

### AgentPurpose enum

```
classify | taxonomy | research_card | ontology | concept_graph |
search_plan | summarize | claim_extract | outline_plan | outline_critic |
outline_revise | chapter_plan | retrieve_rerank | write | review |
edit | verify | terminology | consistency | experiment_design |
statistics_interpret | quality_assess | embed
```

---

## 2. Agent Runtime

```mermaid
sequenceDiagram
  participant WE as Workflow Engine
  participant AR as Agent Registry
  participant MR as Model Router
  participant PR as Prompt Registry
  participant LLM as OpenRouter

  WE->>AR: resolve(agentId)
  AR->>MR: resolveModel(purpose, priority, budget)
  MR-->>AR: modelId
  AR->>PR: load(promptId, version, variables)
  PR-->>AR: rendered messages
  AR->>LLM: chatCompletion(model, messages, schema)
  LLM-->>AR: raw output
  AR->>AR: validate outputSchema
  alt invalid
    AR->>AR: retry or fallback agent
  end
  AR-->>WE: AgentResult
```

---

## 3. Agent Catalog

### 3.1 Research Phase

| id | role | purpose | temp | timeout | output |
|----|------|---------|------|---------|--------|
| `agent.taxonomy.classifier` | Taxonomy Classifier | classify | 0.1 | 30s | `{ domain, subdomain, academicField, speciality }` |
| `agent.research.card_builder` | Research Card Builder | research_card | 0.3 | 120s | ResearchCard schema |
| `agent.research.card_validator` | Research Card Validator | research_card | 0.1 | 60s | `{ ok, issues[], patches? }` |
| `agent.ontology.builder` | Ontology Builder | ontology | 0.35 | 90s | OntologyTree schema |
| `agent.concept.graph_builder` | Concept Graph Builder | concept_graph | 0.35 | 90s | ConceptGraph schema |
| `agent.search.graph_builder` | Search Graph Builder | search_graph | 0.3 | 60s | SearchGraph schema |
| `agent.search.planner` | Search Planner | search_plan | 0.25 | 60s | SearchPlan schema |
| `agent.source.summarizer` | Source Summarizer | summarize | 0.2 | 90s | `{ summary, claims[], entities[] }` |
| `agent.source.claim_extractor` | Claim Extractor | claim_extract | 0.1 | 60s | Claim[] schema |

### 3.2 Planning Phase

| id | role | purpose | temp | timeout | output |
|----|------|---------|------|---------|--------|
| `agent.outline.planner` | Outline Planner | outline_plan | 0.35 | 120s | VkrOutline schema |
| `agent.outline.critic` | Outline Critic | outline_critic | 0.1 | 60s | `{ ok, issues[], severity }` |
| `agent.outline.reviser` | Outline Reviser | outline_revise | 0.3 | 120s | VkrOutline schema |
| `agent.outline.reviewer` | Outline Reviewer | review | 0.1 | 60s | `{ approved, notes[] }` |
| `agent.outline.validator` | Outline Validator | verify | 0.0 | 30s | `{ ok, compliance[] }` — mostly rules |
| `agent.chapter.planner` | Chapter Planner | chapter_plan | 0.35 | 90s | ChapterPlan schema |

### 3.3 Generation Phase

| id | role | purpose | temp | timeout | output |
|----|------|---------|------|---------|--------|
| `agent.retrieval.reranker` | Evidence Reranker | retrieve_rerank | 0.1 | 45s | `{ rankedChunkIds[], scores[] }` |
| `agent.section.writer` | Section Writer | write | 0.55 | 180s | `{ text, figuresJson? }` |
| `agent.section.reviewer` | Section Reviewer | review | 0.1 | 60s | `{ ok, issues[], suggestions[] }` |
| `agent.section.editor` | Section Editor | edit | 0.4 | 120s | `{ text, changes[] }` |
| `agent.section.verifier` | Section Verifier | verify | 0.1 | 45s | `{ ok, claimFlags[] }` |
| `agent.terminology.enforcer` | Terminology Enforcer | terminology | 0.2 | 60s | `{ text, replacements[] }` |
| `agent.consistency.checker` | Consistency Checker | consistency | 0.1 | 90s | `{ ok, conflicts[] }` |

### 3.4 Sub-Pipelines

| id | role | purpose | temp | timeout |
|----|------|---------|------|---------|
| `agent.experiment.designer` | Experiment Designer | experiment_design | 0.35 | 120s |
| `agent.experiment.protocol_writer` | Protocol Writer | experiment_design | 0.3 | 90s |
| `agent.statistics.interpreter` | Statistics Interpreter | statistics_interpret | 0.2 | 60s |

### 3.5 Quality

| id | role | purpose | temp | timeout |
|----|------|---------|------|---------|
| `agent.quality.assessor` | Quality Assessor | quality_assess | 0.1 | 90s |

### 3.6 Non-Agent Handlers

| handler id | role | Notes |
|------------|------|-------|
| `handler.source.discovery` | Multi-pass search | Uses V1 providers adapter |
| `handler.source.verify_v2` | Extended verification | Rules + APIs, no LLM |
| `handler.knowledge.ingest` | Graph ingest | Builds Knowledge Store |
| `handler.claim.verify` | Claim Engine | Evidence matching |
| `handler.rule.engine` | Quality rules | 200+ rules, mostly code |
| `handler.ap.check` | AP adapter | V1 antiplagiat |
| `handler.export.word` | Word Engine | V1 synergy-docx + extensions |
| `handler.memory.update` | Memory layers | Code only |

---

## 4. Priority & Cost Matrix

| Priority | Agent classes | Router behavior |
|----------|---------------|-----------------|
| 10 | classify, validator | Cheapest fast model |
| 8 | critic, verifier, rerank | Balanced |
| 6 | planner, card_builder | Reasoning-capable |
| 4 | writer, editor | Best write model |
| 2 | experiment designer | Reasoning, higher token cap |

`maxCostUsdPerCall` enforced per workflow budget in `WorkflowInstance.metadata`.

---

## 5. Output Validation

All agents **must** return JSON matching `outputSchema`. On failure:

1. Retry with `temperature - 0.1` (floor 0)
2. Retry with `json_repair` prompt appendix
3. Fallback agent if configured
4. Node failure → workflow retry policy

---

## 6. Registry Storage

| Store | Content |
|-------|---------|
| Code registry | `agents/registry.yaml` — source of truth at build |
| DB overlay | `GenerationV2AgentConfig` — admin overrides (model profile, enabled) |
| Runtime cache | In-memory map refreshed on settings change |

---

## 7. Agent ↔ Workflow Node Mapping

Example:

```yaml
node.research.build_card:
  agentId: agent.research.card_builder
  inputFrom:
    node.research.taxonomy: [domain, subdomain, academicField]
    workflow.input: [topic]
  outputTo:
    checkpoint.research_card: $output
    knowledge.graph: seed concepts from keyConcepts
```

Full node map in [WORKFLOW_V2.md](./WORKFLOW_V2.md).
