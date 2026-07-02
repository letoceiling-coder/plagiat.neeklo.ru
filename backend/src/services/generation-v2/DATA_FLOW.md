# V2 Data Flow — Workflow Nodes

> **Freeze:** data contracts per node. Schemas: [SCHEMAS.md](./SCHEMAS.md).  
> **Version header:** all payloads include `_meta: { schemaVersion, nodeId, projectId, producedAt }`.

---

## Legend

| Field | Meaning |
|-------|---------|
| **Validation** | JSON Schema id + rule handlers |
| **Owner** | Agent id or handler id |
| **Persistence** | Where output is stored |
| **Compression** | `none` \| `gzip-json` \| `summarize` \| `truncate` |
| **Lifetime** | TTL or scope |

---

## Research Subgraph

### `node.research.init`

| | |
|---|---|
| **Input** | `{ topic: string, workType: "vkr", targetPages: 65 }` |
| **Output** | `{ projectId: uuid, topic: string, pipelineVersion: "2.0.0", startedAt: iso }` |
| **Validation** | `InitInput@1.0`, `InitOutput@1.0` |
| **Version** | 1.0.0 |
| **Owner** | `handler.research.init` |
| **Persistence** | `GenerationV2Project` row |
| **Compression** | none |
| **Lifetime** | project TTL |

---

### `node.research.taxonomy`

| | |
|---|---|
| **Input** | `{ topic }` + Global Memory seed refs (domain templates) |
| **Output** | `TaxonomyResult`: `{ domain, subdomain, academicField, speciality, specialization, confidence }` |
| **Validation** | `TaxonomyResult@1.0` |
| **Version** | 1.0.0 |
| **Owner** | `agent.taxonomy.classifier` |
| **Persistence** | `GenerationV2Project.domain` + Research Memory blob |
| **Compression** | none |
| **Lifetime** | project |

---

### `node.research.build_card`

| | |
|---|---|
| **Input** | `{ topic, taxonomy: TaxonomyResult }` |
| **Output** | `ResearchCard` (see SCHEMAS) + `{ cardVersion: 1 }` |
| **Validation** | `ResearchCard@1.0` + required fields rule handler |
| **Version** | 1.0.0 |
| **Owner** | `agent.research.card_builder` → `agent.research.card_validator` |
| **Persistence** | `GenerationV2ResearchCard.cardJson` |
| **Compression** | none |
| **Lifetime** | project; immutable versions appended on re-run |

---

### `node.research.ontology`

| | |
|---|---|
| **Input** | `{ topic, researchCard: ResearchCard }` |
| **Output** | `OntologyTree`: `{ root, nodes[], edges[] }` |
| **Validation** | `OntologyTree@1.0` |
| **Version** | 1.0.0 |
| **Owner** | `agent.ontology.builder` |
| **Persistence** | `GenerationV2ResearchCard.ontologyJson` |
| **Compression** | gzip-json if nodes > 200 |
| **Lifetime** | project |

---

### `node.research.concept_graph`

| | |
|---|---|
| **Input** | `{ researchCard, ontology: OntologyTree }` |
| **Output** | `ConceptGraph`: `{ nodes[], edges[], keyConceptIds[] }` |
| **Validation** | `ConceptGraph@1.0` |
| **Version** | 1.0.0 |
| **Owner** | `agent.concept.graph_builder` |
| **Persistence** | `GenerationV2ResearchCard.conceptGraphJson` |
| **Compression** | gzip-json if > 500 nodes |
| **Lifetime** | project |

---

### `node.research.search_graph`

| | |
|---|---|
| **Input** | `{ conceptGraph, researchCard }` |
| **Output** | `SearchGraph`: `{ nodes[], queryEdges[], weightedQueries[] }` |
| **Validation** | `SearchGraph@1.0` |
| **Version** | 1.0.0 |
| **Owner** | `agent.search.graph_builder` |
| **Persistence** | `GenerationV2ResearchCard.searchGraphJson` |
| **Compression** | none |
| **Lifetime** | project |

---

### `node.research.search_plan`

| | |
|---|---|
| **Input** | `{ searchGraph, researchCard, minSources: 40 }` |
| **Output** | `SearchPlan`: `{ passes[], stopConditions }` |
| **Validation** | `SearchPlan@1.0` |
| **Version** | 1.0.0 |
| **Owner** | `agent.search.planner` |
| **Persistence** | Research Memory + checkpoint `after.search_plan` |
| **Compression** | none |
| **Lifetime** | project |

---

### `node.research.source_discovery`

| | |
|---|---|
| **Input** | `{ searchPlan, researchCard }` |
| **Output** | `{ candidates: SourceCandidate[], passStats: PassStat[] }` |
| **Validation** | `SourceCandidate@1.0[]` (V1-compatible fields + v2 extensions) |
| **Version** | 1.0.0 |
| **Owner** | `handler.source.discovery` |
| **Persistence** | transient Redis `disc:candidates:{projectId}`; merged to verify stage |
| **Compression** | gzip-json in Redis |
| **Lifetime** | 24h Redis; not persisted until verified |

---

### `node.research.source_verify`

| | |
|---|---|
| **Input** | `{ candidates[] }` |
| **Output** | `{ verified: StructuredSource[], rejected: RejectRecord[] }` |
| **Validation** | `StructuredSource@1.0`, `sourceScore >= 40`, not retracted |
| **Version** | 1.0.0 |
| **Owner** | `handler.source.verify_v2` |
| **Persistence** | `GenerationV2Source` rows |
| **Compression** | excerpt stored raw; metadata JSONB |
| **Lifetime** | project |

---

### `node.knowledge.build_store`

| | |
|---|---|
| **Input** | `{ verifiedSources: StructuredSource[] }` |
| **Output** | `{ knowledgeGraphId, stats: { chunks, claims, entities, relations, embeddings } }` |
| **Validation** | ingest completeness rules |
| **Version** | 1.0.0 |
| **Owner** | `handler.knowledge.ingest` + `agent.source.summarizer` + `agent.source.claim_extractor` |
| **Persistence** | Chunk, Claim, Entity, Relation, Evidence, Embedding tables |
| **Compression** | chunk text raw; summaries in JSONB |
| **Lifetime** | project; checkpoint `after.research` |

---

## Planning Subgraph

### `node.plan.outline_planner`

| | |
|---|---|
| **Input** | `{ researchCard, sourceBriefs: SourceBrief[], outlineTemplate }` |
| **Output** | `VkrOutline` |
| **Validation** | `VkrOutline@1.0` — 3 chapters × 3 sections |
| **Version** | 1.0.0 |
| **Owner** | `agent.outline.planner` |
| **Persistence** | checkpoint transient until approved |
| **Compression** | none |
| **Lifetime** | until plan approved |

---

### `node.plan.outline_critic`

| | |
|---|---|
| **Input** | `{ outline, researchCard }` |
| **Output** | `CriticReport`: `{ ok, issues[], severity }` |
| **Validation** | `CriticReport@1.0` |
| **Version** | 1.0.0 |
| **Owner** | `agent.outline.critic` |
| **Persistence** | Planning Memory (ephemeral, logged in `GenerationV2Log`) |
| **Compression** | none |
| **Lifetime** | planning phase only |

---

### `node.plan.outline_revision`

| | |
|---|---|
| **Input** | `{ outline, issues: CriticReport }` |
| **Output** | `VkrOutline` (revised) |
| **Validation** | `VkrOutline@1.0` |
| **Version** | 1.0.0 |
| **Owner** | `agent.outline.reviser` |
| **Persistence** | replaces draft outline in checkpoint |
| **Compression** | none |
| **Lifetime** | planning loop max 3 |

---

### `node.plan.outline_validator`

| | |
|---|---|
| **Input** | `{ outline, researchCard }` |
| **Output** | `{ ok, compliance: ComplianceItem[] }` |
| **Validation** | rule handler `outline.compliance.*` |
| **Version** | 1.0.0 |
| **Owner** | `handler.outline.validator` |
| **Persistence** | log only |
| **Compression** | none |
| **Lifetime** | planning |

---

### `node.plan.outline_reviewer`

| | |
|---|---|
| **Input** | `{ outline, researchCard, criticHistory }` |
| **Output** | `{ approved: boolean, notes[] }` |
| **Validation** | `ReviewResult@1.0` |
| **Version** | 1.0.0 |
| **Owner** | `agent.outline.reviewer` |
| **Persistence** | Planning Memory |
| **Compression** | none |
| **Lifetime** | planning |

---

### `node.plan.chapter_planner`

| | |
|---|---|
| **Input** | `{ chapterSpec, researchCard, knowledgeIndex, assignedSourceIds[] }` per chapter |
| **Output** | `ChapterPlan[]` |
| **Validation** | `ChapterPlan@1.0` |
| **Version** | 1.0.0 |
| **Owner** | `agent.chapter.planner` |
| **Persistence** | `GenerationV2ChapterPlan.planJson` |
| **Compression** | none |
| **Lifetime** | project |

---

### `node.plan.chapter_sync`

| | |
|---|---|
| **Input** | `{ outline, chapterPlans[] }` |
| **Output** | `{ sections: SectionSpec[] }` |
| **Validation** | section count = 9 + intro + conclusions + summaries + bib |
| **Version** | 1.0.0 |
| **Owner** | `handler.plan.chapter_sync` |
| **Persistence** | `GenerationV2Section` rows (content null) |
| **Compression** | none |
| **Lifetime** | project; checkpoint `after.plan` |

---

### `gate.plan.approve`

| | |
|---|---|
| **Input** | user `{ confirm: true }` optional `{ outline?, chapterPlans?, researchCard? }` |
| **Output** | `{ gatePassed: true, approvedAt, versions }` |
| **Validation** | min sources, card complete |
| **Version** | 1.0.0 |
| **Owner** | API handler → workflow resume |
| **Persistence** | `ResearchCard.approvedAt`, workflow state `confirmed` |
| **Compression** | none |
| **Lifetime** | permanent |

---

## Writing Subgraph (per section)

### `node.write.load_memory`

| | |
|---|---|
| **Input** | `{ sectionId, projectId }` |
| **Output** | `WriterContext`: `{ researchMemory, projectMemory, chapterMemory, sectionMemory }` |
| **Validation** | memory schema versions match |
| **Version** | 1.0.0 |
| **Owner** | `handler.memory.load` |
| **Persistence** | read-only from DB |
| **Compression** | summaries pre-compressed |
| **Lifetime** | request scope |

---

### `node.write.retriever_plan`

| | |
|---|---|
| **Input** | `{ chapterPlan, projectMemory, sectionSpec }` |
| **Output** | `RetrieverPlan`: `{ primaryQuery, subQueries[], filters, topK }` |
| **Validation** | `RetrieverPlan@1.0` |
| **Version** | 1.0.0 |
| **Owner** | `agent.retrieval.planner` (or handler rules + optional LLM) |
| **Persistence** | Section Memory (cached per section) |
| **Compression** | none |
| **Lifetime** | section write pass |

---

### `node.write.hybrid_search`

| | |
|---|---|
| **Input** | `{ retrieverPlan, projectId }` |
| **Output** | `{ candidates: ScoredChunk[] }` top 40 |
| **Validation** | chunk ids exist in Knowledge Store |
| **Version** | 1.0.0 |
| **Owner** | `handler.retrieval.hybrid` |
| **Persistence** | Redis cache `rag:hybrid:{sectionId}:{queryHash}` |
| **Compression** | none |
| **Lifetime** | 1h Redis |

---

### `node.write.rerank`

| | |
|---|---|
| **Input** | `{ candidates, chapterPlan, retrieverPlan }` |
| **Output** | `{ evidencePacks: EvidencePack[] }` top 8 |
| **Validation** | `EvidencePack@1.0` |
| **Version** | 1.0.0 |
| **Owner** | `agent.retrieval.reranker` + evidence ranking handler |
| **Persistence** | Section Memory |
| **Compression** | excerpt truncate 700 chars |
| **Lifetime** | section |

---

### `node.write.writer`

| | |
|---|---|
| **Input** | `WriterInput` (see SCHEMAS) |
| **Output** | `WriterOutput`: `{ text, figuresJson?, draftClaims[] }` |
| **Validation** | `WriterOutput@1.0`, no FIGURES_JSON leak in text |
| **Version** | 1.0.0 |
| **Owner** | `agent.section.writer` |
| **Persistence** | transient until approve |
| **Compression** | none |
| **Lifetime** | write iteration |

---

### `node.write.reviewer`

| | |
|---|---|
| **Input** | `{ text, chapterPlan, researchCard, writerOutput }` |
| **Output** | `CriticReport` |
| **Validation** | `CriticReport@1.0` |
| **Version** | 1.0.0 |
| **Owner** | `agent.section.reviewer` |
| **Persistence** | Section Memory audit trail |
| **Compression** | none |
| **Lifetime** | section loop |

---

### `node.write.editor`

| | |
|---|---|
| **Input** | `{ text, issues: CriticReport, evidencePacks }` |
| **Output** | `WriterOutput` (revised) |
| **Validation** | `WriterOutput@1.0`, min word count |
| **Version** | 1.0.0 |
| **Owner** | `agent.section.editor` |
| **Persistence** | transient |
| **Compression** | none |
| **Lifetime** | max 2 loops |

---

### `node.write.verifier`

| | |
|---|---|
| **Input** | `{ text, evidencePacks, chapterPlan }` |
| **Output** | `{ ok, claimFlags: ClaimFlag[] }` |
| **Validation** | pre-claim extract validation |
| **Version** | 1.0.0 |
| **Owner** | `agent.section.verifier` |
| **Persistence** | Section Memory |
| **Compression** | none |
| **Lifetime** | section |

---

### `node.write.approve_section`

| | |
|---|---|
| **Input** | `{ sectionId, writerOutput }` |
| **Output** | `{ sectionId, wordCount, claimIds[] }` |
| **Validation** | min words per section kind |
| **Version** | 1.0.0 |
| **Owner** | `handler.write.approve` |
| **Persistence** | `GenerationV2Section.content`, draft claims |
| **Compression** | none |
| **Lifetime** | permanent |

---

### `node.write.update_memory`

| | |
|---|---|
| **Input** | `{ sectionId, writerOutput, claimIds[] }` |
| **Output** | `{ projectMemory, chapterMemory }` updated |
| **Validation** | memory size limits |
| **Version** | 1.0.0 |
| **Owner** | `handler.memory.update` |
| **Persistence** | `GenerationV2ProjectMemory` + chapter blobs |
| **Compression** | summarize if rollingSummary > 3000 tokens |
| **Lifetime** | project; checkpoint per chapter |

---

## Post-Writing Nodes

### `node.fact.claim_engine`

| | |
|---|---|
| **Input** | `{ projectId, sections[], knowledgeGraph }` |
| **Output** | `FactResult`: `{ claims: Claim[], stats, failures[] }` |
| **Validation** | `FactResult@1.0`, confidence thresholds |
| **Version** | 1.0.0 |
| **Owner** | `handler.claim.verify` + `agent.source.claim_extractor` |
| **Persistence** | `GenerationV2Claim`, `GenerationV2Evidence` |
| **Compression** | none |
| **Lifetime** | permanent |

---

### `node.edit.subgraph`

| | |
|---|---|
| **Input** | `{ failedClaims[], sections[] }` |
| **Output** | `{ revisedSections[], resolvedClaimIds[] }` |
| **Validation** | claim status transitions |
| **Version** | 1.0.0 |
| **Owner** | `agent.section.editor` (batch) |
| **Persistence** | section content updates |
| **Compression** | none |
| **Lifetime** | retry max 3 |

---

### `node.terminology.enforce`

| | |
|---|---|
| **Input** | `{ sections[], glossary }` |
| **Output** | `{ sections[], replacements[] }` |
| **Validation** | glossary coverage rules |
| **Version** | 1.0.0 |
| **Owner** | `agent.terminology.enforcer` |
| **Persistence** | section content |
| **Compression** | none |
| **Lifetime** | permanent |

---

### `node.consistency.check`

| | |
|---|---|
| **Input** | `{ researchCard, projectMemory, sections[], chapterPlans[] }` |
| **Output** | `{ ok, conflicts: Conflict[] }` |
| **Validation** | `ConsistencyResult@1.0` |
| **Version** | 1.0.0 |
| **Owner** | `agent.consistency.checker` + rules |
| **Persistence** | log + optional auto-fix patches |
| **Compression** | summarize conflicts |
| **Lifetime** | pre-experiment |

---

## Experiment Subgraph

### `node.experiment.design`

| | |
|---|---|
| **Input** | `{ researchCard, chapterPlans[] }` |
| **Output** | `ExperimentDesign` |
| **Validation** | `ExperimentDesign@1.0` |
| **Owner** | `agent.experiment.designer` |
| **Persistence** | `GenerationV2Experiment.designJson` |

### `node.experiment.protocol`

| | |
|---|---|
| **Input** | `{ experimentDesign, researchCard }` |
| **Output** | `ExperimentProtocol` + `SampleSpec` |
| **Owner** | `agent.experiment.protocol_writer` |
| **Persistence** | `protocolJson`, `sampleSpecJson` |

---

## Statistics Subgraph

### `node.statistics.compute`

| | |
|---|---|
| **Input** | `{ sampleSpec, dataMatrix?, experimentProtocol }` |
| **Output** | `{ computedTables[], computedCharts[], statisticsSummary }` |
| **Validation** | numeric schema; no LLM numbers |
| **Owner** | `handler.statistics.compute` |
| **Persistence** | `GenerationV2StatisticsRun` |

### `node.statistics.interpret`

| | |
|---|---|
| **Input** | `{ computedResults }` |
| **Output** | `{ interpretation, claims[] }` |
| **Owner** | `agent.statistics.interpreter` |
| **Persistence** | Knowledge Store claims |

---

## Figures, Quality, Export

### `node.figures.build`

| | |
|---|---|
| **Input** | `{ sections[], chapterPlans[], statisticsRun?, experiment? }` |
| **Output** | `{ figures: FigureRecord[] }` |
| **Owner** | `handler.figures.build` |
| **Persistence** | `GenerationV2Figure` |

### `node.quality.rule_engine`

| | |
|---|---|
| **Input** | `{ project snapshot }` |
| **Output** | `QualityReport` |
| **Owner** | `handler.rule.engine` |
| **Persistence** | `GenerationV2QualityReport` |

### `node.ap.check`

| | |
|---|---|
| **Input** | `{ bodyText, docxBuffer? }` |
| **Output** | `{ originality, passed, rewriteTargets[] }` |
| **Owner** | `handler.ap.check` |
| **Persistence** | project metadata |

### `node.export.subgraph`

| | |
|---|---|
| **Input** | `{ sections[], figures[], claims[], outline }` |
| **Output** | `{ docxBuffer, bookmarkMap, crossRefMap }` |
| **Owner** | Word Engine handlers |
| **Persistence** | storage key transient |

### `node.export.finalize`

| | |
|---|---|
| **Input** | `{ docxBuffer }` |
| **Output** | `{ docxUrl, pdfUrl, previewHtml }` |
| **Owner** | `handler.export.finalize` |
| **Persistence** | project URLs + storage |

---

## Data Lineage Diagram

```mermaid
flowchart LR
  TOPIC[topic] --> RC[ResearchCard]
  RC --> CG[ConceptGraph]
  CG --> SP[SearchPlan]
  SP --> SRC[StructuredSource]
  SRC --> KG[KnowledgeGraph]
  RC --> OP[Outline]
  KG --> CP[ChapterPlan]
  OP --> CP
  CP --> WC[WriterContext]
  KG --> EP[EvidencePacks]
  WC --> WO[WriterOutput]
  EP --> WO
  WO --> CL[Claims]
  CL --> QR[QualityReport]
  WO --> DOC[DOCX]
```

---

## Cross-Reference

| Document | Relation |
|----------|----------|
| [SCHEMAS.md](./SCHEMAS.md) | JSON Schema definitions |
| [CONTEXT_FLOW.md](./CONTEXT_FLOW.md) | Agent-visible subsets |
| [CACHE_STRATEGY.md](./CACHE_STRATEGY.md) | Redis vs Postgres |
| [TOKEN_BUDGET.md](./TOKEN_BUDGET.md) | Payload size limits |
