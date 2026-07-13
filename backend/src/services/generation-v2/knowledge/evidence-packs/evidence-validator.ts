// @ts-nocheck
import type { EvidencePackV2, EvidenceValidationReport } from "../../shared/types/evidence-pack.types";

export function validateEvidencePacks(packs: EvidencePackV2[], validSourceIds: Set<string>): EvidenceValidationReport {
  const errors: EvidenceValidationReport["errors"] = [];
  const warnings: EvidenceValidationReport["warnings"] = [];

  for (const pack of packs) {
    if (!pack.topic || pack.topic.length < 5) {
      errors.push({ code: "missing_topic", severity: "error", message: "Topic required", packId: pack.id });
    }
    if (!pack.claims.length) {
      warnings.push({ code: "no_claims", severity: "warning", message: "Pack has no claims", packId: pack.id });
    }
    if (pack.confidence < 0 || pack.confidence > 1) {
      errors.push({ code: "invalid_confidence", severity: "error", message: "Confidence out of range", packId: pack.id });
    }
    if (pack.coverage < 0 || pack.coverage > 1) {
      errors.push({ code: "invalid_coverage", severity: "error", message: "Coverage out of range", packId: pack.id });
    }
    for (const cit of pack.citations) {
      if (!validSourceIds.has(cit.sourceId)) {
        errors.push({
          code: "invalid_citation_source",
          severity: "error",
          message: `Citation source unknown: ${cit.sourceId}`,
          packId: pack.id,
        });
      }
    }
    if (pack.evidence.length && !pack.citations.length) {
      warnings.push({ code: "evidence_without_citation", severity: "warning", message: "Evidence without citations", packId: pack.id });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    checkedAt: new Date().toISOString(),
  };
}
