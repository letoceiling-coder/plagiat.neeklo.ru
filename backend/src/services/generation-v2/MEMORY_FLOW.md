# V2 Memory Flow

> Six memory layers — size limits, TTL, compression, merge, summarization.

---

## 1. Memory Stack

```mermaid
flowchart TB
  GM[Global Memory]
  RM[Research Memory]
  PM[Project Memory]
  CM[Chapter Memory]
  SM[Section Memory]
  SE[Session Memory]

  GM -.read.-> RM
  RM --> PM
  PM --> CM
  CM --> SM
  SE -.UI/API.-> PM
```

---

## 2. Global Memory

| Property | Value |
|----------|-------|
| **Scope** | Platform-wide, read-only at runtime |
| **Owner** | Admin releases |
| **Storage** | `GenerationV2GlobalKnowledge` + static YAML |
| **Size** | ~2 MB total (templates, VAK list, ontology seeds) |
| **TTL** | Versioned; no expiry until new release |
| **Compression** | gzip at rest |
| **Merge** | Replace on deploy (semver) |
| **Summarization** | N/A — curated |

### Contents

```yaml
GlobalMemory:
  complianceRules: Synergy spec summary
  domainOntologySeeds: Record<domain, OntologySeed>
  vakJournalList: { issn, title, tier }
  lawIndex: { shortName, url }
  styleRules: string[]           # UTF-8 clean
  bannedPhrases: string[]
  outlineTemplate: VkrOutline
```

### Consumers

Taxonomy classifier, outline validator, rule engine, writer styleRules variable.

---

## 3. Research Memory

| Property | Value |
|----------|-------|
| **Scope** | One project, research phase |
| **Owner** | `handler.memory.research` |
| **Storage** | `GenerationV2ResearchCard` JSONB columns + blob `researchMemoryJson` |
| **Size cap** | 512 KB JSON |
| **TTL** | Project lifetime; frozen after `checkpoint.after.research` |
| **Compression** | gzip-json if > 128 KB |
| **Merge** | Append-only version counter on re-run |
| **Summarization** | `searchPassStats` rolled into 200-token summary |

### Contents

```yaml
ResearchMemory:
  taxonomy: TaxonomyResult
  researchCard: ResearchCard
  ontology: OntologyTree
  conceptGraph: ConceptGraph
  searchGraph: SearchGraph
  searchPlan: SearchPlan
  searchPassStats: PassStat[]
  sourceDiscoverySummary: { totalCandidates, verified, rejected, avgScore }
  knowledgeIngestStats: { chunks, claims, entities }
  frozenAt: iso | null
```

### Lifecycle

```
build → mutate during research nodes → freeze at after.research
     → read-only during writing (except user edit via API before confirm)
```

---

## 4. Project Memory

| Property | Value |
|----------|-------|
| **Scope** | One project, entire generation after confirm |
| **Owner** | `handler.memory.update` after each section |
| **Storage** | `GenerationV2ProjectMemory` table |
| **Size cap** | 256 KB JSON |
| **TTL** | Project lifetime |
| **Compression** | summarize-on-write |
| **Merge** | Incremental merge after each section |
| **Summarization** | rollingSummary every 2 sections or when > 3000 tokens |

### Contents

```yaml
ProjectMemory:
  version: number
  rollingSummary: string          # narrative of work so far
  glossary: Record<term, definition>
  introducedConcepts: string[]
  objectFacts: Record<key, value>
  establishedClaimIds: uuid[]
  crossReferences: CrossRef[]
  openIssues: string[]
  chapterSummaries: Record<number, string>  # max 400 tokens each
  terminologyLocked: string[]     # must not change after ch1 done
  lastUpdatedSectionId: uuid
```

### Summarization algorithm (spec)

1. After section approve: append 150-token section summary to rolling buffer
2. If rollingSummary > 3000 tokens → `agent.memory.summarizer` (or handler truncate+merge) → target 2000 tokens
3. Preserve: objectFacts, glossary, establishedClaimIds (never summarized away)
4. chapterSummaries updated when last section of chapter completes

### Merge rules

| Event | Merge action |
|-------|--------------|
| Section written | Add glossary terms, claims, crossRefs |
| Claim verified | Add to establishedClaimIds |
| User edit glossary | Override with version bump |
| Terminology pass | Lock terminologyLocked |

---

## 5. Chapter Memory

| Property | Value |
|----------|-------|
| **Scope** | One chapter (1–3) |
| **Owner** | `handler.memory.chapter` |
| **Storage** | `GenerationV2ChapterPlan.planJson` + `chapterMemoryJson` |
| **Size cap** | 64 KB per chapter |
| **TTL** | Until chapter complete, then frozen |
| **Compression** | none |
| **Merge** | Reset at chapter start; accumulate per section |
| **Summarization** | chapter summary → ProjectMemory.chapterSummaries on chapter end |

### Contents

```yaml
ChapterMemory:
  chapterNum: number
  goal: string                    # from ChapterPlan
  claimsEstablished: uuid[]
  termsUsed: string[]
  tablesPlanned: string[]         # captions
  figuresPlanned: string[]
  sectionOrder: uuid[]
  sectionSummaries: Record<sectionId, string>  # max 200 tokens
  retrievalQueriesUsed: string[]
  status: active | frozen
```

### Flow

```
ChapterPlanner creates plan → ChapterMemory initialized
  → each section: update sectionSummaries, claims, terms
  → last section in chapter: freeze → push summary to ProjectMemory
```

---

## 6. Section Memory

| Property | Value |
|----------|-------|
| **Scope** | One section write pass |
| **Owner** | write subgraph |
| **Storage** | `GenerationV2Section.memorySnapshot` JSONB |
| **Size cap** | 32 KB |
| **TTL** | 1 hour during write; persisted snapshot after approve |
| **Compression** | excerpt truncate |
| **Merge** | Replace each write iteration |
| **Summarization** | N/A — holds working state |

### Contents

```yaml
SectionMemory:
  sectionId: uuid
  retrieverPlan: RetrieverPlan
  evidencePackIds: uuid[]
  evidencePacks: EvidencePack[]   # truncated excerpts
  writerIterations: number
  criticReports: CriticReport[]    # max last 2
  draftClaimIds: uuid[]
  wordCount: number
  status: drafting | approved
```

---

## 7. Session Memory

| Property | Value |
|----------|-------|
| **Scope** | Browser session (cookie) |
| **Owner** | Frontend + API |
| **Storage** | Redis `session:{token}` + localStorage project ids |
| **Size cap** | 16 KB |
| **TTL** | 7 days (match V1 cookie) |
| **Compression** | none |
| **Merge** | Last-write-wins |
| **Summarization** | N/A |

### Contents

```yaml
SessionMemory:
  sessionToken: string
  trackedProjectIds: uuid[]
  lastVisitedProjectId: uuid | null
  uiState: Record<string, unknown>  # draft plan edits not yet saved
  eventCursor: string | null        # SSE resume
```

**Never passed to LLM agents.**

---

## 8. Memory Flow Diagram

```mermaid
sequenceDiagram
  participant WF as Workflow
  participant RM as Research Memory
  participant PM as Project Memory
  participant CM as Chapter Memory
  participant SM as Section Memory

  WF->>RM: freeze after research
  loop each section
    WF->>PM: load rollingSummary + glossary
    WF->>CM: load chapter state
    WF->>SM: init retriever + evidence
    WF->>SM: writer iterations
    WF->>SM: approve → persist content
    WF->>CM: merge section summary
    WF->>PM: merge glossary + claims
    alt chapter complete
      WF->>CM: freeze
      WF->>PM: chapterSummaries[ch]
    end
  end
```

---

## 9. Size Budget Summary

| Layer | Cap | Typical |
|-------|-----|---------|
| Global | 2 MB | 500 KB |
| Research | 512 KB | 120 KB |
| Project | 256 KB | 80 KB |
| Chapter | 64 KB × 3 | 25 KB |
| Section | 32 KB | 12 KB |
| Session | 16 KB | 2 KB |

---

## 10. Invalidation

| Trigger | Invalidated |
|---------|-------------|
| User edits Research Card | Research Memory unfrozen; re-run from ontology |
| User edits plan | Chapter plans + sections reset content |
| Section rewrite | Section Memory + downstream chapter/project summaries for that section |
| Source re-verify | Knowledge Store chunks; RAG Redis keys for project |
| Claim rejected → editor fix | Section Memory, affected ProjectMemory claims |

See [CACHE_STRATEGY.md](./CACHE_STRATEGY.md).
