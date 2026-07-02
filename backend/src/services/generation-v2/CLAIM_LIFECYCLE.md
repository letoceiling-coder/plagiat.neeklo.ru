# V2 Claim Lifecycle

> End-to-end data lifecycle for factual claims. Schema: [SCHEMAS.md](./SCHEMAS.md#claim).

---

## 1. State Machine

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> extracted: extract
  extracted --> verifying: verify
  verifying --> verified: confidence >= threshold
  verifying --> unsupported: no evidence
  unsupported --> revising: editor branch
  revising --> extracted: re-extract
  unsupported --> removed: max retries
  revising --> rewritten: text changed
  rewritten --> extracted: re-extract
  verified --> cited: citation attached
  cited --> stored: persist
  stored --> referenced: export xref
  removed --> [*]
  referenced --> [*]
```

---

## 2. Stages

### 2.1 Origin — Claim Types

| Origin | Created by | Example |
|--------|------------|---------|
| `source` | Knowledge ingest | Claim from paper abstract |
| `generated` | Writer / statistics | Sentence in VKR text |
| `experiment` | Experiment pipeline | Hypothesis result statement |
| `statistics` | Statistics compute | "Среднее значение = 4.2" |

---

### 2.2 Extract

**Triggers:**
- Knowledge ingest (`agent.source.claim_extractor`) — source claims
- Section verifier (inline flags)
- Document-wide Claim Engine (`node.fact.claim_engine`)

**Input:** raw text (chunk or section)

**Output:** `ClaimDraft[]`

```yaml
ClaimDraft:
  text: string
  type: numeric | factual | attribution | legal | methodological
  sectionId: uuid | null
  sourceChunkId: uuid | null
  span: { start, end } | null
  polarity: supports | contradicts | neutral
```

**Validation:** min length 12 chars; must contain predicate

**Persistence:** transient → `draft` status in memory

---

### 2.3 Verify

**Handler:** `handler.claim.verify`

**Matching pipeline:**

```mermaid
flowchart LR
  C[Claim text] --> N[normalize]
  N --> L[lexical match vs Knowledge Store]
  N --> S[semantic match vs claim embeddings]
  L --> M[merge scores]
  S --> M
  M --> E[attach Evidence candidates]
  E --> CONF[confidence score]
```

**Confidence formula:**

```
confidence = 0.35 * lexicalMatch
           + 0.35 * semanticSimilarity
           + 0.15 * sourceScore / 100
           + 0.10 * evidenceExactQuote
           + 0.05 * hasAttribution
```

**Threshold:** `GEN_V2_CLAIM_MIN_CONFIDENCE = 0.6` (DECISIONS)

---

### 2.4 Evidence

**Evidence node** links claim to source material:

```yaml
Evidence:
  id: uuid
  claimId: uuid
  chunkId: uuid
  sourceId: uuid
  excerpt: string              # max 500 chars
  matchScore: 0-1
  matchMethod: lexical | semantic | exact_quote | numeric
```

**Rules:**
- Numeric claims require numeric match in excerpt OR explicit "расчёт" with formula ref
- Legal claims require `sourceType: law` evidence
- Attribution claims require author+year match in source metadata

---

### 2.5 Citation

**Generated after verify success:**

```yaml
Citation:
  inText: string               # e.g. "Иванов (2024)"
  sourceId: uuid
  bibliographyIndex: number | null
  format: gost
```

**Handler:** reuses V1 `citations.ts` adapter with claim-linked source

---

### 2.6 Confidence

| Range | Status | Action |
|-------|--------|--------|
| ≥ 0.85 | verified | auto-approve |
| 0.60 – 0.84 | verified | approve + flag in metrics |
| 0.40 – 0.59 | unsupported | → revision branch |
| < 0.40 | unsupported | → remove or rewrite |

---

### 2.7 Revision

**Branch:** `node.edit.subgraph` triggered by `FactFailed` event

**Input:** `{ claimId, sectionId, evidenceGap, suggestedFix }`

**Editor agent receives:**
- failing claim text
- nearest evidence packs
- instruction: rewrite with attribution OR remove claim

**Output:** revised section text → re-enter **Extract**

**Max loops:** 3 per claim; 10 per project

---

### 2.8 Approved

Claim status `verified` + citation attached + section approved

**Gate:** section cannot `approve_section` if critical claims (numeric, legal) remain `unsupported`

---

### 2.9 Stored

**Persistence:**

| Table | Fields |
|-------|--------|
| `GenerationV2Claim` | full Claim record |
| `GenerationV2Evidence` | evidence links |
| `GenerationV2Relation` | claim → entity → concept edges |

**Knowledge Graph update:** generated claims become nodes; edges to evidence and sources

---

### 2.10 Referenced

**Export phase:**

- In-text citations already in section text
- Export builds `citationMap: claimId → bookmarkId`
- Cross-refs in DOCX link claims to bibliography entries
- Quality rules verify every numeric paragraph has `claimId` with status `verified`

---

## 3. Claim Lifecycle Sequence

```mermaid
sequenceDiagram
  participant W as Writer
  participant CE as Claim Engine
  participant KS as Knowledge Store
  participant E as Editor
  participant DB as Postgres
  participant EX as Export

  W->>CE: section text
  CE->>CE: extract claims
  CE->>KS: match evidence
  KS-->>CE: evidence + scores
  alt confidence OK
    CE->>CE: attach citation
    CE->>DB: store verified
  else fail
    CE->>E: revision request
    E->>W: revised text
    CE->>CE: re-extract
  end
  DB->>EX: claim map
  EX->>EX: cross-refs
```

---

## 4. Data Mutations

| Stage | claim.status | evidence | citation | section.content |
|-------|--------------|----------|----------|-----------------|
| Extract | draft | — | — | unchanged |
| Verify fail | unsupported | optional partial | — | — |
| Revision | rewritten | — | — | **changed** |
| Verified | verified | created | created | may add cite |
| Removed | removed | — | — | **sentence removed** |
| Stored | verified | persisted | persisted | final |
| Referenced | verified | — | xref ids | final |

---

## 5. Events

| Event | Payload |
|-------|---------|
| `ClaimExtracted` | `{ claimId, sectionId, type }` |
| `ClaimVerified` | `{ claimId, confidence, sourceId }` |
| `FactFailed` | `{ claimId, confidence, sectionId, reason }` |
| `ClaimRemoved` | `{ claimId, sectionId }` |
| `ClaimReferenced` | `{ claimId, bookmarkId }` |

---

## 6. Relation to V1

V1 `strictFactGuard` **deletes sentences** without audit trail.

V2 Claim Engine **never silent delete** — always:
1. `removed` status + log, OR
2. `rewritten` with new claim linkage

V1 adapter not used in V2 path.

---

## 7. Metrics

Per project claim dashboard:

```yaml
ClaimMetrics:
  total: number
  byStatus: Record<status, count>
  byType: Record<type, count>
  avgConfidence: number
  verifiedRate: number          # target >= 85%
  revisionCount: number
  removedCount: number
```
