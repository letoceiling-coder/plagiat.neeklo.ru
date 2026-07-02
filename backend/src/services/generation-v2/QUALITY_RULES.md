# V2 Quality Rules — Rule Engine Specification

> Not a flat checklist — structured **Rule Registry** with auto-fix and retry.  
> Target: **200+ rules** at full maturity; **Phase 1: 50**, **Phase 5: 200+**.

---

## 1. Rule Engine Architecture

```mermaid
flowchart TD
  REG[Rule Registry vN]
  RUN[Rule Runner]
  CTX[Project Snapshot]
  FIX[Auto Fix Handler]
  RET[Retry Orchestrator]
  REP[QualityReport]

  REG --> RUN
  CTX --> RUN
  RUN -->|fail + autofix| FIX
  FIX --> RUN
  RUN -->|fail + retryBranch| RET
  RET --> WF[Workflow branch]
  RUN --> REP
```

---

## 2. Rule Schema

```yaml
Rule:
  id: string                    # e.g. struct.outline.sections.count
  version: string               # semver
  category: RuleCategory
  severity: error | warning | info
  description: string
  check:
    type: code | jsonpath | llm_assist
    handler: string             # registry key
    params: object
  autoFix:
    enabled: boolean
    handler: string | null
    maxAttempts: number
  retry:
    workflowBranch: string | null   # e.g. node.edit.subgraph
    maxWorkflowRetries: number
  dependsOn: string[]           # other rules run first
  enabled: boolean
  tags: string[]
```

### RuleCategory enum

```
structure | research | sources | claims | terminology | consistency |
figures | experiment | statistics | memory | ap | docx | encoding | compliance
```

---

## 3. Categories

### 3.1 Structure (`structure.*`)

| Rule id | Severity | Check |
|---------|----------|-------|
| `struct.outline.chapters.count` | error | exactly 3 chapters |
| `struct.outline.sections.per_chapter` | error | 3 sections each |
| `struct.sections.required_kinds` | error | intro, conclusion, bibliography present |
| `struct.body.word_count.min` | error | bodyWords >= 12000 |
| `struct.section.min_words` | warning | per-section minimums |
| `struct.pages.estimated` | warning | ~65 pages ±15% |

**Auto-fix:** `struct.section.min_words` → trigger section expand agent (max 2)

---

### 3.2 Research (`research.*`)

| Rule id | Severity | Check |
|---------|----------|-------|
| `research.card.complete` | error | all required ResearchCard fields |
| `research.card.object_match_topic` | error | object in topic string |
| `research.questions.covered` | warning | each researchQuestion in body |
| `research.hypothesis.addressed` | warning | if hypothesis set, ch2/ch3 mention |
| `research.novelty.mentioned` | info | novelty in intro |

**Auto-fix:** none — return to planning gate

---

### 3.3 Sources (`sources.*`)

| Rule id | Severity | Check |
|---------|----------|-------|
| `sources.count.min` | error | verified >= 40 (hard 8) |
| `sources.relevance.min_score` | error | all sources relevance >= 4 |
| `sources.composite.avg` | warning | avg sourceScore >= 55 |
| `sources.retracted.none` | error | no retracted=true |
| `sources.foreign.ratio` | warning | foreign <= cap by domain |
| `sources.year.range` | error | 2023-2026 |
| `sources.ru.minimum` | warning | >= 60% RU sources (non-IT) |
| `sources.offtopic.none` | error | offtopic count = 0 |

**Auto-fix:** `sources.count.min` → workflow branch `node.research.source_discovery` supplemental (max 1)

---

### 3.4 Claims (`claims.*`)

| Rule id | Severity | Check |
|---------|----------|-------|
| `claims.verified.rate` | error | verified / total >= 0.85 |
| `claims.numeric.grounded` | error | numeric claims all verified |
| `claims.legal.sourced` | error | legal claims have law source |
| `claims.unsupported.max` | error | unsupported <= 5% |
| `claims.citation.format` | warning | GOST in-text format |
| `claims.removed.logged` | info | all removed have audit |

**Auto-fix:** `claims.unsupported` → `node.edit.subgraph` (max 3)

**Retry:** fail → editor branch

---

### 3.5 Terminology (`terminology.*`)

| Rule id | Severity | Check |
|---------|----------|-------|
| `term.glossary.coverage` | warning | expected terms used |
| `term.inconsistent.max` | error | <= 3 variant forms per term |
| `term.locked.violations` | error | no changes to locked terms |
| `term.latin.cyrillic` | warning | no Latin author duplicates |

**Auto-fix:** `term.inconsistent` → `node.terminology.enforce`

---

### 3.6 Consistency (`consistency.*`)

| Rule id | Severity | Check |
|---------|----------|-------|
| `cons.goal.tasks.alignment` | error | tasks support goal |
| `cons.object.throughout` | error | object same in ch2/ch3 |
| `cons.chapter.goal.met` | warning | chapter summaries address goals |
| `cons.table.figure.refs` | warning | each table referenced in text |
| `cons.experiment.stats.align` | error | if experiment, stats exist |

**Auto-fix:** limited — LLM consistency agent

---

### 3.7 Figures (`figures.*`)

| Rule id | Severity | Check |
|---------|----------|-------|
| `fig.count.min` | warning | >= 5 total |
| `fig.practical.min` | warning | ch2+3 >= 4 tables |
| `fig.caption.quality` | warning | no generic captions |
| `fig.offtopic.none` | error | pedagogy/IT artifact rules |
| `fig.data.schema` | error | table headers >= 2 cols, rows >= 2 |

**Auto-fix:** remove offtopic figures; regenerate weak tables (max 2)

---

### 3.8 Experiment (`experiment.*`)

| Rule id | Severity | Check |
|---------|----------|-------|
| `exp.required.when_type` | error | if experimentType != none, design exists |
| `exp.protocol.complete` | error | sample + method present |
| `exp.hypothesis.link` | warning | links to research card |
| `exp.ethics.mentioned` | info | if survey, ethics note |

**Skip category** if `experimentType=none`.

---

### 3.9 Statistics (`statistics.*`)

| Rule id | Severity | Check |
|---------|----------|-------|
| `stats.required.when_empirical` | error | computed tables exist |
| `stats.no_llm_numbers` | error | numbers trace to compute run |
| `stats.table.schema` | error | valid numeric cells |
| `stats.interpretation.present` | warning | interpreter output exists |

---

### 3.10 AP (`ap.*`)

| Rule id | Severity | Check |
|---------|----------|-------|
| `ap.originality.min` | error | >= target_uniqueness |
| `ap.ai.score.max` | warning | aiScore < 45 |
| `ap.bibliography.excluded` | error | bib excluded from check |

**Auto-fix:** AP rewrite loop (V1 adapter, max 5 iter)

**Retry:** `node.ap.check` → `node.edit.subgraph`

---

### 3.11 DOCX (`docx.*`)

| Rule id | Severity | Check |
|---------|----------|-------|
| `docx.mojibake.none` | error | no CP1251 artifacts |
| `docx.toc.present` | warning | TOC field exists (phase 2) |
| `docx.bookmarks.refs` | warning | cross-refs resolve |
| `docx.margin.compliance` | error | Synergy margins |

---

### 3.12 Encoding (`encoding.*`)

| Rule id | Severity | Check |
|---------|----------|-------|
| `enc.utf8.valid` | error | valid UTF-8 all sections |
| `enc.no_service_leaks` | error | no FIGURES_JSON, SourceRef |
| `enc.no_markdown.tables` | error | no pipe tables in body |

**Auto-fix:** `enc.no_service_leaks` → sanitize handler

---

### 3.13 Compliance (`compliance.*`)

V1 bridge from `quality-gate.ts`:

| Rule id | Source |
|---------|--------|
| `compliance.weak_practical_chapter` | V1 domain markers ch2 |
| `compliance.weak_project_chapter` | V1 domain markers ch3 |
| `compliance.weak_topic_focus` | V1 keyword coverage |

---

## 4. Rule Registry Versioning

```yaml
RuleRegistry:
  version: "2.0.0"
  releasedAt: iso
  rules: Rule[]                 # 200+ entries
  checksum: sha256
```

Pinned in `Workflow.version`. Stored in `GenerationV2RuleVersion` table.

---

## 5. Auto-Fix Protocol

```mermaid
sequenceDiagram
  participant RE as Rule Engine
  participant FIX as Auto Fix
  participant WF as Workflow

  RE->>RE: run rule
  alt failed + autoFix
    RE->>FIX: invoke handler
    FIX->>WF: optional node trigger
    FIX-->>RE: patched snapshot
    RE->>RE: re-run rule
  end
```

| Priority | Fix type | Max attempts |
|----------|----------|--------------|
| 1 | sanitize (encoding) | 1 |
| 2 | terminology enforce | 1 |
| 3 | section expand | 2 |
| 4 | claim editor branch | 3 |
| 5 | source supplemental | 1 |
| 6 | AP rewrite | 5 |

---

## 6. Retry Protocol

| Severity | On fail after auto-fix |
|----------|------------------------|
| error | block export; trigger `retry.workflowBranch` if configured |
| warning | log; allow export if <= 5 warnings |
| info | log only |

**Max quality gate passes:** 3 per project

```
Pass 1 → auto-fix → re-run all error rules
Pass 2 → workflow branches (edit, sources)
Pass 3 → human error state
```

---

## 7. QualityReport Output

See [SCHEMAS.md](./SCHEMAS.md#qualityreport).

```yaml
QualityReport:
  passed: boolean
  ruleRegistryVersion: string
  passRate: number
  errors: QualityIssue[]
  warnings: QualityIssue[]
  infos: QualityIssue[]
  autoFixesApplied: AutoFixRecord[]
  retriesUsed: number
  generatedAt: iso
```

---

## 8. Rule Count Roadmap

| Phase | Rules | Categories |
|-------|-------|------------|
| 1 | 50 | structure, sources, claims, encoding |
| 3 | 100 | + terminology, consistency, figures |
| 5 | 200+ | + experiment, statistics, docx, compliance |
| 8 | 220+ | + cross-ref, TOC validation |

---

## 9. LLM-Assist Rules

Small subset uses `agent.quality.assessor`:

- `research.questions.covered`
- `cons.chapter.goal.met`
- `fig.caption.quality`

Input capped 12k tokens — see [TOKEN_BUDGET.md](./TOKEN_BUDGET.md).

All other rules: deterministic code handlers.

---

## 10. V1 Bridge

File: `rules/v1-bridge.yaml` — imports V1 `buildQualityReport` checks as rule handlers.

V1 quality gate **not called directly** — logic re-registered in Rule Engine.
