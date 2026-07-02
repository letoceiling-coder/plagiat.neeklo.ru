# V2 JSON Schemas

> **Schema version namespace:** `https://neeklo.ru/schemas/vkr-v2/{name}@{version}`  
> All runtime payloads include `_meta: { schemaVersion, nodeId?, projectId, producedAt }`.

---

## Meta (all payloads)

```json
{
  "$id": "Meta@1.0",
  "type": "object",
  "required": ["schemaVersion", "projectId", "producedAt"],
  "properties": {
    "schemaVersion": { "type": "string", "pattern": "^[0-9]+\\.[0-9]+\\.[0-9]+$" },
    "nodeId": { "type": "string" },
    "projectId": { "type": "string", "format": "uuid" },
    "producedAt": { "type": "string", "format": "date-time" }
  }
}
```

---

## ResearchCard

```json
{
  "$id": "ResearchCard@1.0",
  "type": "object",
  "required": [
    "domain", "subdomain", "academicField", "speciality", "specialization",
    "subject", "goal", "tasks", "methods", "researchType",
    "researchQuestions", "novelty", "practicalValue", "limitations",
    "expectedResults", "practicalPart", "experimentType",
    "keyConcepts", "keywords", "technologies",
    "requiredStandards", "requiredLaws", "legalBase",
    "expectedStructure", "confidence", "version"
  ],
  "properties": {
    "domain": { "type": "string", "minLength": 2 },
    "subdomain": { "type": "string" },
    "academicField": { "type": "string", "minLength": 2 },
    "speciality": { "type": "string" },
    "specialization": { "type": "string" },
    "object": { "type": ["string", "null"] },
    "subject": { "type": "string", "minLength": 5 },
    "goal": { "type": "string", "minLength": 20 },
    "tasks": { "type": "array", "items": { "type": "string" }, "minItems": 3, "maxItems": 8 },
    "methods": { "type": "array", "items": { "type": "string" }, "minItems": 2 },
    "researchType": {
      "enum": ["theoretical", "empirical", "mixed", "engineering", "legal"]
    },
    "researchQuestions": { "type": "array", "items": { "type": "string" }, "minItems": 1, "maxItems": 5 },
    "hypothesis": { "type": ["string", "null"] },
    "novelty": { "type": "string", "minLength": 20 },
    "practicalValue": { "type": "string", "minLength": 20 },
    "limitations": { "type": "array", "items": { "type": "string" } },
    "expectedResults": { "type": "array", "items": { "type": "string" }, "minItems": 2 },
    "practicalPart": { "type": "string" },
    "experimentType": {
      "enum": ["none", "survey", "case_study", "prototype", "ab_test", "expert_review", "mixed"]
    },
    "keyConcepts": { "type": "array", "items": { "type": "string" }, "minItems": 3 },
    "keywords": { "type": "array", "items": { "type": "string" }, "minItems": 5 },
    "technologies": { "type": "array", "items": { "type": "string" } },
    "requiredStandards": { "type": "array", "items": { "type": "string" } },
    "requiredLaws": { "type": "array", "items": { "type": "string" } },
    "legalBase": { "type": "array", "items": { "type": "string" } },
    "expectedStructure": { "type": "string" },
    "confidence": {
      "type": "object",
      "additionalProperties": { "type": "number", "minimum": 0, "maximum": 1 }
    },
    "version": { "type": "integer", "minimum": 1 },
    "approvedAt": { "type": ["string", "null"], "format": "date-time" }
  }
}
```

---

## ChapterPlan

```json
{
  "$id": "ChapterPlan@1.0",
  "type": "object",
  "required": [
    "chapterNum", "title", "goal", "expectedOutcome",
    "expectedClaims", "expectedEvidence", "expectedSources",
    "expectedTables", "expectedFigures", "expectedTerminology",
    "expectedResults", "retrievalQuery", "constraints", "targetWords", "status"
  ],
  "properties": {
    "chapterNum": { "type": "integer", "minimum": 1, "maximum": 3 },
    "title": { "type": "string", "minLength": 5 },
    "goal": { "type": "string", "minLength": 20 },
    "expectedOutcome": { "type": "string", "minLength": 20 },
    "expectedClaims": { "type": "array", "items": { "type": "string" }, "minItems": 2 },
    "expectedEvidence": { "type": "array", "items": { "type": "string" } },
    "expectedSources": { "type": "array", "items": { "type": "string", "format": "uuid" } },
    "expectedTables": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["caption", "purpose"],
        "properties": {
          "caption": { "type": "string" },
          "purpose": { "type": "string" },
          "dataHint": { "type": "string" }
        }
      }
    },
    "expectedFigures": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["kind", "caption", "purpose"],
        "properties": {
          "kind": { "enum": ["table", "chart", "diagram"] },
          "caption": { "type": "string" },
          "purpose": { "type": "string" }
        }
      }
    },
    "expectedTerminology": { "type": "array", "items": { "type": "string" } },
    "expectedResults": { "type": "array", "items": { "type": "string" } },
    "experimentSection": { "type": "boolean", "default": false },
    "retrievalQuery": { "type": "string", "minLength": 10 },
    "constraints": { "type": "array", "items": { "type": "string" } },
    "targetWords": { "type": "integer", "minimum": 500 },
    "status": { "enum": ["draft", "approved"] }
  }
}
```

---

## Claim

```json
{
  "$id": "Claim@1.0",
  "type": "object",
  "required": ["id", "projectId", "text", "type", "origin", "confidence", "status"],
  "properties": {
    "id": { "type": "string", "format": "uuid" },
    "projectId": { "type": "string", "format": "uuid" },
    "sectionId": { "type": ["string", "null"], "format": "uuid" },
    "sourceChunkId": { "type": ["string", "null"], "format": "uuid" },
    "text": { "type": "string", "minLength": 8 },
    "type": {
      "enum": ["numeric", "factual", "attribution", "legal", "methodological"]
    },
    "origin": { "enum": ["source", "generated", "experiment", "statistics"] },
    "polarity": { "enum": ["supports", "contrasts", "neutral"], "default": "supports" },
    "confidence": { "type": "number", "minimum": 0, "maximum": 1 },
    "status": {
      "enum": ["draft", "extracted", "verifying", "verified", "unsupported", "revising", "rewritten", "removed", "cited", "stored", "referenced"]
    },
    "citation": {
      "type": ["object", "null"],
      "properties": {
        "inText": { "type": "string" },
        "sourceId": { "type": "string", "format": "uuid" },
        "bibliographyIndex": { "type": ["integer", "null"] },
        "format": { "const": "gost" }
      }
    },
    "evidenceIds": { "type": "array", "items": { "type": "string", "format": "uuid" } },
    "span": {
      "type": ["object", "null"],
      "properties": {
        "start": { "type": "integer" },
        "end": { "type": "integer" }
      }
    },
    "auditTrail": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "at": { "type": "string", "format": "date-time" },
          "action": { "type": "string" },
          "fromStatus": { "type": "string" },
          "toStatus": { "type": "string" },
          "note": { "type": "string" }
        }
      }
    }
  }
}
```

---

## Evidence

```json
{
  "$id": "Evidence@1.0",
  "type": "object",
  "required": ["id", "claimId", "chunkId", "sourceId", "excerpt", "matchScore", "matchMethod"],
  "properties": {
    "id": { "type": "string", "format": "uuid" },
    "claimId": { "type": "string", "format": "uuid" },
    "chunkId": { "type": "string", "format": "uuid" },
    "sourceId": { "type": "string", "format": "uuid" },
    "excerpt": { "type": "string", "maxLength": 500 },
    "matchScore": { "type": "number", "minimum": 0, "maximum": 1 },
    "matchMethod": {
      "enum": ["lexical", "semantic", "exact_quote", "numeric", "hybrid"]
    }
  }
}
```

---

## Memory

```json
{
  "$id": "ProjectMemory@1.0",
  "type": "object",
  "required": ["version", "rollingSummary", "glossary", "introducedConcepts", "objectFacts", "establishedClaimIds", "crossReferences", "openIssues", "chapterSummaries"],
  "properties": {
    "version": { "type": "integer", "minimum": 1 },
    "rollingSummary": { "type": "string", "maxLength": 12000 },
    "glossary": {
      "type": "object",
      "additionalProperties": { "type": "string" }
    },
    "introducedConcepts": { "type": "array", "items": { "type": "string" } },
    "objectFacts": {
      "type": "object",
      "additionalProperties": { "type": "string" }
    },
    "establishedClaimIds": { "type": "array", "items": { "type": "string", "format": "uuid" } },
    "crossReferences": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["fromSectionId", "toSectionId", "relation"],
        "properties": {
          "fromSectionId": { "type": "string", "format": "uuid" },
          "toSectionId": { "type": "string", "format": "uuid" },
          "relation": { "type": "string" }
        }
      }
    },
    "openIssues": { "type": "array", "items": { "type": "string" } },
    "chapterSummaries": {
      "type": "object",
      "additionalProperties": { "type": "string" }
    },
    "terminologyLocked": { "type": "array", "items": { "type": "string" } },
    "lastUpdatedSectionId": { "type": ["string", "null"], "format": "uuid" }
  }
}
```

```json
{
  "$id": "ResearchMemory@1.0",
  "type": "object",
  "required": ["taxonomy", "researchCard", "searchPlan", "frozenAt"],
  "properties": {
    "taxonomy": { "$ref": "TaxonomyResult@1.0" },
    "researchCard": { "$ref": "ResearchCard@1.0" },
    "ontology": { "type": "object" },
    "conceptGraph": { "type": "object" },
    "searchGraph": { "type": "object" },
    "searchPlan": { "$ref": "SearchPlan@1.0" },
    "searchPassStats": { "type": "array" },
    "sourceDiscoverySummary": { "type": "object" },
    "knowledgeIngestStats": { "type": "object" },
    "frozenAt": { "type": ["string", "null"], "format": "date-time" }
  }
}
```

---

## WorkflowState

```json
{
  "$id": "WorkflowState@1.0",
  "type": "object",
  "required": ["workflowId", "workflowVersion", "currentState", "currentNodes", "completedNodes", "progress"],
  "properties": {
    "workflowId": { "const": "vkr-generation-v2" },
    "workflowVersion": { "type": "string" },
    "currentState": {
      "enum": [
        "draft", "researching", "research_failed", "plan_ready", "planning",
        "awaiting_approval", "confirmed", "writing", "fact_checking", "editing",
        "terminology", "consistency", "experiment", "statistics", "figures",
        "quality_gate", "quality_failed", "ap_check", "exporting", "done", "error"
      ]
    },
    "currentNodes": { "type": "array", "items": { "type": "string" } },
    "completedNodes": {
      "type": "object",
      "additionalProperties": { "$ref": "NodeResult@1.0" }
    },
    "failedNodes": { "type": "object" },
    "checkpoints": {
      "type": "object",
      "additionalProperties": { "type": "string" }
    },
    "progress": { "type": "integer", "minimum": 0, "maximum": 100 },
    "pausedAtGate": { "type": ["string", "null"] },
    "costUsd": { "type": "number" },
    "tokensUsed": { "type": "integer" }
  }
}
```

```json
{
  "$id": "NodeResult@1.0",
  "type": "object",
  "required": ["nodeId", "status", "output", "startedAt", "finishedAt"],
  "properties": {
    "nodeId": { "type": "string" },
    "status": { "enum": ["success", "failed", "skipped", "rolled_back"] },
    "output": { "type": "object" },
    "metrics": {
      "type": "object",
      "properties": {
        "tokensIn": { "type": "integer" },
        "tokensOut": { "type": "integer" },
        "latencyMs": { "type": "integer" },
        "costUsd": { "type": "number" },
        "retries": { "type": "integer" }
      }
    },
    "startedAt": { "type": "string", "format": "date-time" },
    "finishedAt": { "type": "string", "format": "date-time" }
  }
}
```

---

## KnowledgeObject

```json
{
  "$id": "StructuredSource@1.0",
  "type": "object",
  "required": ["id", "bibliographic", "verification", "scores", "content", "status"],
  "properties": {
    "id": { "type": "string", "format": "uuid" },
    "bibliographic": {
      "type": "object",
      "required": ["title"],
      "properties": {
        "title": { "type": "string" },
        "authors": { "type": "array", "items": { "type": "string" } },
        "year": { "type": ["integer", "null"] },
        "doi": { "type": ["string", "null"] },
        "isbn": { "type": ["string", "null"] },
        "url": { "type": ["string", "null"] },
        "publisher": { "type": ["string", "null"] },
        "language": { "type": "string" },
        "country": { "type": ["string", "null"] },
        "type": { "enum": ["article", "book", "law", "dissertation", "website"] }
      }
    },
    "verification": {
      "type": "object",
      "required": ["status", "verifyMethod", "doiConfidence", "retracted", "sourceScore"],
      "properties": {
        "status": { "enum": ["verified", "rejected", "pending"] },
        "verifyMethod": { "type": "string" },
        "doiConfidence": { "type": "number", "minimum": 0, "maximum": 1 },
        "retracted": { "type": "boolean" },
        "isbnValid": { "type": ["boolean", "null"] },
        "citationCount": { "type": ["integer", "null"] },
        "journalQuality": {
          "type": "object",
          "properties": {
            "tier": { "enum": ["vak", "scopus", "wos", "rsci", "unknown", "predatory"] },
            "score": { "type": "number" }
          }
        },
        "sourceScore": { "type": "number", "minimum": 0, "maximum": 100 },
        "scoreBreakdown": { "type": "object" }
      }
    },
    "scores": {
      "type": "object",
      "properties": {
        "source": { "type": "number" },
        "publisher": { "type": "number" },
        "author": { "type": "number" },
        "journal": { "type": "number" },
        "composite": { "type": "number" }
      }
    },
    "content": {
      "type": "object",
      "required": ["excerpt", "chunks", "summary"],
      "properties": {
        "excerpt": { "type": "string" },
        "chunks": { "type": "array", "items": { "type": "string", "format": "uuid" } },
        "summary": { "type": "string" },
        "keyClaims": { "type": "array", "items": { "type": "string" } },
        "entities": { "type": "array", "items": { "type": "string" } },
        "tags": { "type": "array", "items": { "type": "string" } }
      }
    },
    "status": { "enum": ["verified", "rejected"] }
  }
}
```

```json
{
  "$id": "EvidencePack@1.0",
  "type": "object",
  "required": ["id", "chunkId", "sourceId", "excerpt", "citationLabel", "sourceScore", "evidenceScore"],
  "properties": {
    "id": { "type": "string", "format": "uuid" },
    "chunkId": { "type": "string", "format": "uuid" },
    "sourceId": { "type": "string", "format": "uuid" },
    "excerpt": { "type": "string", "maxLength": 700 },
    "citationLabel": { "type": "string" },
    "sourceScore": { "type": "number" },
    "evidenceScore": { "type": "number", "minimum": 0, "maximum": 1 },
    "conceptTags": { "type": "array", "items": { "type": "string" } },
    "claimIds": { "type": "array", "items": { "type": "string", "format": "uuid" } }
  }
}
```

---

## WriterInput

```json
{
  "$id": "WriterInput@1.0",
  "type": "object",
  "required": [
    "projectId", "sectionId", "sectionTitle", "sectionKind", "targetWords",
    "cardBrief", "chapterPlan", "evidencePacks", "citationGuide"
  ],
  "properties": {
    "projectId": { "type": "string", "format": "uuid" },
    "sectionId": { "type": "string", "format": "uuid" },
    "sectionTitle": { "type": "string" },
    "sectionKind": {
      "enum": ["introduction", "section", "chapter_summary", "conclusion", "bibliography"]
    },
    "chapterNum": { "type": ["integer", "null"] },
    "targetWords": { "type": "integer" },
    "cardBrief": {
      "type": "object",
      "properties": {
        "object": { "type": ["string", "null"] },
        "subject": { "type": "string" },
        "goal": { "type": "string" },
        "researchType": { "type": "string" },
        "keyConcepts": { "type": "array", "items": { "type": "string" }, "maxItems": 8 }
      }
    },
    "chapterPlan": { "$ref": "ChapterPlan@1.0" },
    "projectMemorySlice": {
      "type": "object",
      "properties": {
        "rollingSummary": { "type": "string" },
        "glossary": { "type": "object" }
      }
    },
    "chapterMemorySlice": {
      "type": "object",
      "properties": {
        "sectionSummaries": { "type": "object" },
        "termsUsed": { "type": "array", "items": { "type": "string" } }
      }
    },
    "evidencePacks": {
      "type": "array",
      "items": { "$ref": "EvidencePack@1.0" },
      "maxItems": 8
    },
    "citationGuide": { "type": "string" },
    "domainRules": { "type": "string" },
    "priorDraft": { "type": ["string", "null"] },
    "reviewIssues": { "type": "array", "items": { "type": "object" } }
  }
}
```

---

## WriterOutput

```json
{
  "$id": "WriterOutput@1.0",
  "type": "object",
  "required": ["text", "wordCount"],
  "properties": {
    "text": { "type": "string", "minLength": 100 },
    "wordCount": { "type": "integer", "minimum": 1 },
    "figuresJson": {
      "type": ["array", "null"],
      "items": {
        "type": "object",
        "required": ["kind", "caption"],
        "properties": {
          "kind": { "enum": ["table", "chart"] },
          "caption": { "type": "string" },
          "ref": { "type": "integer" },
          "headers": { "type": "array", "items": { "type": "string" } },
          "rows": { "type": "array", "items": { "type": "array" } },
          "type": { "type": "string" },
          "labels": { "type": "array" },
          "series": { "type": "array" },
          "note": { "type": "string" }
        }
      }
    },
    "draftClaims": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "text": { "type": "string" },
          "type": { "type": "string" }
        }
      }
    },
    "changes": {
      "type": "array",
      "items": { "type": "string" },
      "description": "Editor agent only"
    }
  }
}
```

---

## FactResult

```json
{
  "$id": "FactResult@1.0",
  "type": "object",
  "required": ["projectId", "claims", "stats", "failures", "passed"],
  "properties": {
    "projectId": { "type": "string", "format": "uuid" },
    "claims": {
      "type": "array",
      "items": { "$ref": "Claim@1.0" }
    },
    "stats": {
      "type": "object",
      "required": ["total", "verified", "unsupported", "removed", "avgConfidence"],
      "properties": {
        "total": { "type": "integer" },
        "verified": { "type": "integer" },
        "unsupported": { "type": "integer" },
        "removed": { "type": "integer" },
        "avgConfidence": { "type": "number" },
        "verifiedRate": { "type": "number" }
      }
    },
    "failures": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["claimId", "sectionId", "reason", "confidence"],
        "properties": {
          "claimId": { "type": "string", "format": "uuid" },
          "sectionId": { "type": "string", "format": "uuid" },
          "reason": { "type": "string" },
          "confidence": { "type": "number" },
          "suggestedFix": { "type": "string" }
        }
      }
    },
    "passed": { "type": "boolean" }
  }
}
```

---

## QualityReport

```json
{
  "$id": "QualityReport@1.0",
  "type": "object",
  "required": ["passed", "ruleRegistryVersion", "passRate", "errors", "warnings", "generatedAt"],
  "properties": {
    "passed": { "type": "boolean" },
    "ruleRegistryVersion": { "type": "string" },
    "passRate": { "type": "number", "minimum": 0, "maximum": 1 },
    "errors": {
      "type": "array",
      "items": { "$ref": "QualityIssue@1.0" }
    },
    "warnings": {
      "type": "array",
      "items": { "$ref": "QualityIssue@1.0" }
    },
    "infos": {
      "type": "array",
      "items": { "$ref": "QualityIssue@1.0" }
    },
    "autoFixesApplied": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "ruleId": { "type": "string" },
          "handler": { "type": "string" },
          "success": { "type": "boolean" },
          "at": { "type": "string", "format": "date-time" }
        }
      }
    },
    "retriesUsed": { "type": "integer" },
    "metrics": {
      "type": "object",
      "properties": {
        "bodyWords": { "type": "integer" },
        "sources": { "type": "integer" },
        "claimsVerifiedRate": { "type": "number" },
        "figures": { "type": "integer" }
      }
    },
    "generatedAt": { "type": "string", "format": "date-time" }
  }
}
```

```json
{
  "$id": "QualityIssue@1.0",
  "type": "object",
  "required": ["ruleId", "severity", "message"],
  "properties": {
    "ruleId": { "type": "string" },
    "severity": { "enum": ["error", "warning", "info"] },
    "message": { "type": "string" },
    "location": {
      "type": "object",
      "properties": {
        "sectionId": { "type": "string" },
        "claimId": { "type": "string" },
        "figureId": { "type": "string" }
      }
    },
    "autoFixAvailable": { "type": "boolean" }
  }
}
```

---

## Supporting Schemas

```json
{
  "$id": "TaxonomyResult@1.0",
  "type": "object",
  "required": ["domain", "subdomain", "academicField", "speciality", "specialization", "confidence"],
  "properties": {
    "domain": { "type": "string" },
    "subdomain": { "type": "string" },
    "academicField": { "type": "string" },
    "speciality": { "type": "string" },
    "specialization": { "type": "string" },
    "confidence": { "type": "number" }
  }
}
```

```json
{
  "$id": "SearchPlan@1.0",
  "type": "object",
  "required": ["passes", "stopConditions"],
  "properties": {
    "passes": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["id", "priority", "queries", "limit"],
        "properties": {
          "id": { "type": "string" },
          "priority": { "type": "integer" },
          "queries": { "type": "array", "items": { "type": "string" } },
          "providers": { "type": "array", "items": { "type": "string" } },
          "limit": { "type": "integer" }
        }
      }
    },
    "stopConditions": {
      "type": "object",
      "properties": {
        "minVerifiedSources": { "type": "integer" },
        "minCompositeScore": { "type": "number" },
        "maxPasses": { "type": "integer" }
      }
    }
  }
}
```

```json
{
  "$id": "VkrOutline@1.0",
  "description": "Compatible with V1 VKR_OUTLINE_TEMPLATE structure",
  "type": "object",
  "required": ["introduction", "chapters", "conclusion", "bibliography"],
  "properties": {
    "introduction": { "type": "object", "properties": { "title": { "type": "string" }, "targetPages": { "type": "number" } } },
    "chapters": { "type": "array", "minItems": 3, "maxItems": 3 },
    "conclusion": { "type": "object" },
    "bibliography": { "type": "object" },
    "appendices": { "type": "array" }
  }
}
```

```json
{
  "$id": "CriticReport@1.0",
  "type": "object",
  "required": ["ok", "issues"],
  "properties": {
    "ok": { "type": "boolean" },
    "issues": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["code", "message"],
        "properties": {
          "code": { "type": "string" },
          "message": { "type": "string" },
          "severity": { "enum": ["error", "warning", "info"] },
          "location": { "type": "string" }
        }
      }
    },
    "severity": { "enum": ["low", "medium", "high"] }
  }
}
```

---

## Schema Index

| Schema | Version | Primary consumers |
|--------|---------|-------------------|
| ResearchCard | 1.0 | All phases |
| ChapterPlan | 1.0 | Planner, writer, RAG |
| Claim | 1.0 | Claim engine, export |
| Evidence | 1.0 | Claim engine |
| ProjectMemory | 1.0 | Writer, consistency |
| WorkflowState | 1.0 | Workflow engine |
| StructuredSource | 1.0 | Knowledge ingest |
| EvidencePack | 1.0 | Writer, editor |
| WriterInput | 1.0 | Writer agent |
| WriterOutput | 1.0 | Writer, editor, export |
| FactResult | 1.0 | Quality, workflow |
| QualityReport | 1.0 | API, export gate |

Cross-reference: [DATA_FLOW.md](./DATA_FLOW.md), [CLAIM_LIFECYCLE.md](./CLAIM_LIFECYCLE.md).
