// @ts-nocheck
import type { KnowledgeGraphSnapshot } from "./knowledge-graph-builder";

export interface ValidationIssue {
  code: string;
  severity: "error" | "warning";
  message: string;
}

export interface KnowledgeValidationReport {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  checkedAt: string;
}

export function validateKnowledgeGraph(graph: KnowledgeGraphSnapshot): KnowledgeValidationReport {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const nodeIds = new Set(graph.nodes.map((n) => n.id));

  for (const e of graph.edges) {
    if (!nodeIds.has(e.from)) {
      errors.push({ code: "orphan_edge_from", severity: "error", message: `Edge from missing node: ${e.from}` });
    }
    if (!nodeIds.has(e.to)) {
      errors.push({ code: "orphan_edge_to", severity: "error", message: `Edge to missing node: ${e.to}` });
    }
  }

  const claimNodes = graph.nodes.filter((n) => n.kind === "claim");
  const entityNodes = graph.nodes.filter((n) => n.kind === "entity");
  if (!claimNodes.length) warnings.push({ code: "no_claims", severity: "warning", message: "Graph has no claim nodes" });
  if (!entityNodes.length) warnings.push({ code: "no_entities", severity: "warning", message: "Graph has no entity nodes" });

  if (graph.contradictions.length > 0) {
    warnings.push({
      code: "contradictions_present",
      severity: "warning",
      message: `${graph.contradictions.length} contradictions detected`,
    });
  }

  if (graph.duplicates.length > 0) {
    warnings.push({
      code: "duplicate_knowledge",
      severity: "warning",
      message: `${graph.duplicates.length} duplicate knowledge pairs`,
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    checkedAt: new Date().toISOString(),
  };
}
