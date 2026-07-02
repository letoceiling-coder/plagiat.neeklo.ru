# V2 Model Router

> No hardcoded models in agents or workflow. All resolution via Model Router.

---

## 1. Purpose

Route `AgentPurpose + priority + budget + overrides` → concrete OpenRouter model ID with fallback chain.

---

## 2. Model Profile

Profiles abstract vendor models:

```yaml
ModelProfile:
  id: fast | balanced | reasoning | write | audit | embed
  description: string
  candidates:                  # ordered fallback chain
    - modelId: google/gemini-2.5-flash
      maxInputTokens: 128000
      costPer1MInput: 0.15
      costPer1MOutput: 0.60
    - modelId: deepseek/deepseek-chat
      ...
  defaultTemperature: number
  supportsJsonSchema: boolean
  supportsEmbedding: boolean
```

---

## 3. Purpose → Profile Map

| AgentPurpose | Default Profile | Override env |
|--------------|-----------------|--------------|
| classify, taxonomy | fast | `GEN_V2_PROFILE_CLASSIFY` |
| research_card, ontology, concept_graph | reasoning | `GEN_V2_PROFILE_RESEARCH` |
| search_plan, summarize | fast | `GEN_V2_PROFILE_SEARCH` |
| outline_plan, chapter_plan, experiment_design | reasoning | `GEN_V2_PROFILE_PLAN` |
| outline_critic, review, verify, consistency | audit | `GEN_V2_PROFILE_AUDIT` |
| write, edit | write | `GEN_V2_PROFILE_WRITE` |
| retrieve_rerank, claim_extract | balanced | `GEN_V2_PROFILE_BALANCED` |
| embed | embed | `GEN_V2_PROFILE_EMBED` |
| quality_assess | audit | `GEN_V2_PROFILE_QUALITY` |

---

## 4. Resolution Algorithm

```mermaid
flowchart TD
  A[Agent invocation] --> B{Admin override for agentId?}
  B -->|yes| M[Use fixed modelId]
  B -->|no| C{Settings openrouter_model forced?}
  C -->|purpose=write only| M
  C -->|no| D[Map purpose → profile]
  D --> E[Load profile candidates]
  E --> F{Budget remaining?}
  F -->|no| G[Downgrade to cheaper candidate]
  F -->|yes| H[Pick primary candidate]
  H --> I{Health check cache}
  I -->|429/5xx recent| J[Try next candidate]
  I -->|ok| M
  G --> M
  J --> H
```

---

## 5. Override Layers (precedence high → low)

1. **Per-invocation** — workflow node config `modelOverride`
2. **Per-agent DB config** — `GenerationV2AgentConfig.modelId`
3. **Per-purpose env** — `GEN_V2_MODEL_WRITE=...`
4. **Settings service** — `openrouter_model` (write/edit only)
5. **Profile default** — `models/profiles.yaml`
6. **System fallback** — V1 env `GEN_MODEL_WRITE` etc.

---

## 6. Embedding Router

Separate path for `purpose=embed`:

```yaml
EmbedProfile:
  candidates:
    - openai/text-embedding-3-small
    - google/gemini-embedding-001
  dimensions: 1536
  batchSize: 32
  normalize: true
```

Stored in `GenerationV2Embedding` with `modelId` + `profileVersion` for re-embed migrations.

---

## 7. Health & Circuit Breaker

| Signal | Action |
|--------|--------|
| 429 rate limit | Cooldown 60s on model; try next candidate |
| 5xx | 2 failures → skip 5 min |
| Invalid schema 3× | Switch to audit profile model |
| Cost budget exceeded | Downgrade profile one tier |

State in Redis: `model_router:health:{modelId}`.

---

## 8. Metrics Integration

Every resolution logs:

```yaml
ModelResolution:
  projectId, agentId, purpose
  profileId, modelId, candidateIndex
  reason: primary | downgrade | override | fallback
  timestamp
```

Aggregated in [AI Metrics](./PIPELINE_V2.md#ai-metrics).

---

## 9. Configuration Files (implementation phase)

```
generation-v2/models/
  profiles.yaml       # profile definitions
  purpose-map.yaml    # purpose → profile
  embed.yaml          # embedding config
```

**No hardcoded model strings in TypeScript** except profile YAML defaults.

---

## 10. V1 Compatibility

Model Router may delegate to V1 `chatCompletion()` adapter for mock mode:

```
if GEN_MOCK_MODE || !OPENROUTER_API_KEY → MockModelProvider
```

V1 `env.genModelWrite` etc. used only as layer 6 fallback.
