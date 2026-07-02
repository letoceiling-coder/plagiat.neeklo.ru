# V2 Prompt Registry

> Versioned prompts. UTF-8 only. No inline prompt strings in agents.

---

## 1. Prompt Definition Schema

```yaml
Prompt:
  id: string                    # e.g. research.card.system
  version: string               # semver MAJOR.MINOR.PATCH
  purpose: AgentPurpose
  status: draft | active | deprecated
  language: ru
  messages:
    - role: system | user | assistant
      template: string          # Mustache-style {{variables}}
  variables:
    - name: string
      required: boolean
      description: string
      maxLength: number | null
  expectedOutput:
    format: json | text | markdown
    schema: JSONSchema | null
  fallback:
    promptId: string
    version: string             # downgrade prompt on failure
  metadata:
    author: string
    changelog: string
    benchmarkScore: number | null
  tags: string[]
```

---

## 2. Versioning Policy

| Change type | Version bump | Example |
|-------------|--------------|---------|
| Wording fix, same schema | PATCH | 1.0.0 → 1.0.1 |
| New variables, backward compatible | MINOR | 1.0.1 → 1.1.0 |
| Schema / role change | MAJOR | 1.1.0 → 2.0.0 |

### Pinning

- Agents pin `promptRef.version` in registry (e.g. `1.2.0`)
- `latest` allowed only for non-critical agents (critic, reranker)
- Production workflows pin prompt set in `Workflow.version`

### Prompt Version Table (DB)

```
GenerationV2PromptVersion
  promptId, version, hash, content, activatedAt, deprecatedAt
```

Content hash (SHA-256) for audit reproducibility.

---

## 3. Registry Layout

```
generation-v2/prompts/
  registry.yaml                 # index of all prompts
  research/
    card.system.v1.0.0.txt
    card.user.v1.0.0.txt
  ontology/
    tree.system.v1.0.0.txt
  outline/
    planner.system.v1.0.0.txt
    critic.system.v1.0.0.txt
  writer/
    section.system.v1.0.0.txt
    section.user.v1.0.0.txt
  ...
```

---

## 4. Render Pipeline

```mermaid
sequenceDiagram
  participant AR as Agent Runtime
  participant PR as Prompt Registry
  participant VAL as Variable Validator

  AR->>PR: load(id, version)
  PR->>PR: resolve file + merge registry metadata
  AR->>VAL: validate required variables
  VAL-->>AR: ok | missing[]
  AR->>PR: render(template, vars)
  PR-->>AR: LlmMessage[]
```

---

## 5. Prompt Catalog (initial freeze set)

| prompt id | version | agent | variables |
|-----------|---------|-------|-------------|
| `research.card.system` | 1.0.0 | card_builder | compliance_rules |
| `research.card.user` | 1.0.0 | card_builder | topic, taxonomy, vkr_template |
| `research.card.validator` | 1.0.0 | card_validator | card_json, required_fields |
| `ontology.tree.system` | 1.0.0 | ontology.builder | domain_schema |
| `ontology.tree.user` | 1.0.0 | ontology.builder | topic, research_card |
| `concept.graph.user` | 1.0.0 | concept.graph_builder | ontology, research_card |
| `search.graph.user` | 1.0.0 | search.graph_builder | concept_graph |
| `search.plan.user` | 1.0.0 | search.planner | search_graph, research_card |
| `outline.planner.user` | 1.0.0 | outline.planner | research_card, source_briefs, template |
| `outline.critic.user` | 1.0.0 | outline.critic | outline, research_card |
| `outline.reviser.user` | 1.0.0 | outline.reviser | outline, issues |
| `chapter.plan.user` | 1.0.0 | chapter.planner | chapter, research_card, sources |
| `writer.section.system` | 1.0.0 | section.writer | style_rules, domain_rules |
| `writer.section.user` | 1.0.0 | section.writer | section_plan, memory, evidence |
| `writer.review.user` | 1.0.0 | section.reviewer | text, plan |
| `writer.edit.user` | 1.0.0 | section.editor | text, review_issues |
| `claim.extract.user` | 1.0.0 | claim_extractor | section_text |
| `terminology.enforce.user` | 1.0.0 | terminology.enforcer | text, glossary |
| `consistency.check.user` | 1.0.0 | consistency.checker | memory, sections_summary |
| `experiment.design.user` | 1.0.0 | experiment.designer | research_card, chapter_plans |

---

## 6. Expected Output Schemas

Each JSON prompt links to `$ref: schemas/{name}.json`:

| Schema | Used by |
|--------|---------|
| `ResearchCardV2.json` | card_builder |
| `OntologyTree.json` | ontology.builder |
| `ConceptGraph.json` | concept.graph_builder |
| `SearchPlan.json` | search.planner |
| `ChapterPlanV2.json` | chapter.planner |
| `WriterOutput.json` | section.writer |
| `CriticReport.json` | critics, reviewers |
| `ClaimBatch.json` | claim_extractor |

---

## 7. Fallback Chain

```yaml
research.card.system:
  version: 1.0.0
  fallback:
    promptId: research.card.system
    version: 0.9.0   # previous stable

writer.section.system:
  version: 1.0.0
  fallback:
    promptId: writer.section.minimal
    version: 1.0.0   # shorter prompt on token overflow
```

---

## 8. Quality Guards

| Guard | Rule |
|-------|------|
| Encoding | CI rejects non-UTF-8 |
| Mojibake | Regex scan on render; block if detected |
| Variable leak | Post-render check for `{{unresolved}}` |
| Schema example | User prompts include one-shot JSON example where needed |

---

## 9. Migration from V1

V1 `writer.ts` STYLE_RULES (mojibake) **not imported**. Clean rewrite in `writer.section.system v1.0.0`.

Reusable content extracted manually:
- Synergy structure requirements → `compliance_rules` variable
- IT/legaltech domain rules → `domain_rules` variable
- FIGURES_JSON protocol → `WriterOutput.json` schema docs

---

## 10. Admin API (future)

```
GET  /api/admin/v2/prompts
GET  /api/admin/v2/prompts/:id/versions
POST /api/admin/v2/prompts/:id/activate/:version
```

Read-only in Phase 1; DB overlay Phase 3.
