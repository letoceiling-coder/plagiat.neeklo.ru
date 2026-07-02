# V2 Token Budget

> Per-agent context limits, output caps, cost budgets, compression.  
> Token estimate: **1 token ≈ 4 chars (RU)** unless model tokenizer available.

---

## 1. Project-Level Budget

| Budget | Default | Env override |
|--------|---------|--------------|
| Max total cost per VKR | $8.00 USD | `GEN_V2_MAX_COST_USD` |
| Max total input tokens | 2_000_000 | `GEN_V2_MAX_INPUT_TOKENS` |
| Max total output tokens | 400_000 | `GEN_V2_MAX_OUTPUT_TOKENS` |
| Hard stop at | 95% any limit | workflow pause + error |

---

## 2. Agent Token Matrix

### Research Phase

| Agent | Max input | Max output | Est. cost/call | Compression | Restrictions |
|-------|-----------|------------|----------------|-------------|--------------|
| `agent.taxonomy.classifier` | 1_500 | 256 | $0.002 | topic truncate 2000 char | — |
| `agent.research.card_builder` | 6_000 | 4_096 | $0.015 | card template static in system | JSON only |
| `agent.research.card_validator` | 8_000 | 512 | $0.005 | full card | JSON only |
| `agent.ontology.builder` | 5_000 | 3_072 | $0.012 | — | — |
| `agent.concept.graph_builder` | 8_000 | 4_096 | $0.018 | ontology summary if >2000 tok | — |
| `agent.search.graph_builder` | 6_000 | 2_048 | $0.010 | concept list cap 40 nodes | — |
| `agent.search.planner` | 5_000 | 2_048 | $0.008 | — | — |
| `agent.source.summarizer` | 4_000 | 1_024 | $0.006 | excerpt max 3000 char | per source batch 5 |
| `agent.source.claim_extractor` | 3_000 | 1_536 | $0.005 | chunk text max 2500 tok | per chunk |

### Planning Phase

| Agent | Max input | Max output | Est. cost/call | Compression | Restrictions |
|-------|-----------|------------|----------------|-------------|--------------|
| `agent.outline.planner` | 12_000 | 4_096 | $0.025 | sourceBriefs: 40×120 char | JSON outline |
| `agent.outline.critic` | 10_000 | 512 | $0.004 | outline only | JSON |
| `agent.outline.reviser` | 12_000 | 4_096 | $0.025 | issues list max 20 | — |
| `agent.outline.reviewer` | 8_000 | 512 | $0.004 | — | — |
| `agent.chapter.planner` | 10_000 | 3_072 | $0.015 | knowledge index summary | per chapter |

### Generation Phase

| Agent | Max input | Max output | Est. cost/call | Compression | Restrictions |
|-------|-----------|------------|----------------|-------------|--------------|
| `agent.retrieval.reranker` | 8_000 | 512 | $0.004 | 40×300 char excerpts | per section |
| `agent.section.writer` | 16_000 | 8_192 | $0.080 | see WriterInput packing | per section |
| `agent.section.reviewer` | 8_000 | 512 | $0.005 | section text max 6000 tok | — |
| `agent.section.editor` | 14_000 | 6_144 | $0.060 | evidence 8×700 char | max 2 loops |
| `agent.section.verifier` | 6_000 | 512 | $0.004 | — | — |
| `agent.terminology.enforcer` | 20_000 | 4_096 | $0.040 | batch 3 sections | post-write |
| `agent.consistency.checker` | 24_000 | 1_024 | $0.015 | section summaries 300 tok × N | once |

### Sub-Pipelines

| Agent | Max input | Max output | Est. cost/call | Compression | Restrictions |
|-------|-----------|------------|----------------|-------------|--------------|
| `agent.experiment.designer` | 10_000 | 3_072 | $0.015 | — | skip if experiment none |
| `agent.experiment.protocol_writer` | 8_000 | 2_048 | $0.010 | — | — |
| `agent.statistics.interpreter` | 4_000 | 1_024 | $0.005 | computed only, no raw data | — |
| `agent.quality.assessor` | 12_000 | 512 | $0.005 | quality summary | optional LLM rules |

### Embedding

| Profile | Batch size | Dimensions | Max tokens/batch |
|---------|------------|------------|------------------|
| embed | 32 chunks | 1536 | 8_000 total |

---

## 3. WriterInput Packing Budget

| Component | Token budget | Overflow strategy |
|-----------|--------------|-------------------|
| System prompt + style rules | 900 | static, cached prompt hash |
| CardBrief | 400 | truncate goal/tasks |
| ChapterPlan | 600 | drop expectedTables detail |
| ProjectMemory.rollingSummary | 800 | summarize |
| ChapterMemory | 400 | section titles only |
| EvidencePacks × 8 | 3_200 | 400 tok each, truncate excerpt |
| CitationGuide | 500 | top 15 sources |
| Section title + target words | 100 | — |
| **Total target** | **≤ 7_000** | hard truncate evidence first |

**Max output:** 8_192 tokens (~5500 words RU) per section call.

---

## 4. Cost Model (estimate)

```
costUsd = (inputTokens / 1e6) * model.inputPrice
        + (outputTokens / 1e6) * model.outputPrice
```

Tracked in `GenerationV2Metrics`. Workflow pauses if `project.metadata.costUsd >= GEN_V2_MAX_COST_USD`.

---

## 5. Compression Techniques

| Technique | When | Savings |
|-----------|------|---------|
| **CardBrief** | Writer, reviewer | ~70% vs full ResearchCard |
| **Excerpt truncate** | Evidence packs, reranker | 500→400 chars |
| **Source brief** | Planners | title+author+year only |
| **Rolling summary** | Project memory | 3000→2000 tokens |
| **Batch summarizer** | Many sources | 5 sources per LLM call |
| **Static prompt cache** | OpenRouter cache hit | system prompts |
| **Skip agent** | experimentType=none | 100% experiment agents |

---

## 6. Restrictions & Guards

| Rule | Enforcement |
|------|-------------|
| No full chunk corpus in one prompt | retriever caps 8 packs |
| No cross-project context | projectId scope |
| Bibliography not in writer body pass | separate section kind |
| Max 3 outline revision loops | workflow |
| Max 2 editor loops per section | write subgraph |
| Max 3 claim revision loops | claim engine |
| Mock mode | zero cost, fixed tokens |

---

## 7. Typical Project Totals (65-page VKR)

| Phase | Input tokens | Output tokens | Est. cost |
|-------|--------------|---------------|-----------|
| Research | 180_000 | 45_000 | $1.20 |
| Planning | 80_000 | 25_000 | $0.65 |
| Writing (14 sections × 2 passes) | 900_000 | 180_000 | $4.50 |
| Post-process | 120_000 | 30_000 | $0.60 |
| Embeddings | 200_000 | — | $0.15 |
| **Total** | **~1.5M** | **~280k** | **~$7.10** |

---

## 8. Model Router interaction

When budget > 80% consumed:

1. Downgrade profile one tier (write → balanced)
2. Reduce evidence packs 8 → 5
3. Skip optional `agent.quality.assessor` LLM pass
4. Disable second editor loop

See [MODELS_V2.md](./MODELS_V2.md).
