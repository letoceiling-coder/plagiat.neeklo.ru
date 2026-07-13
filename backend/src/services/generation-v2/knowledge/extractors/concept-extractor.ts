// @ts-nocheck
import { randomUUID } from "crypto";
import type { ExtractionContext, KnowledgeConcept } from "../../shared/types/knowledge.types";
import { MAX_CONCEPTS_PER_SOURCE } from "../knowledge-constants";

function normalizeConcept(label: string): string {
  return label.trim().toLowerCase();
}

export function extractConcepts(ctx: ExtractionContext, excerpt: string, title: string): KnowledgeConcept[] {
  const out: KnowledgeConcept[] = [];
  const seen = new Set<string>();
  const haystack = `${title} ${excerpt}`.toLowerCase();

  for (const kc of ctx.keyConcepts) {
    const norm = normalizeConcept(kc);
    if (seen.has(norm)) continue;
    if (haystack.includes(norm) || norm.length <= 12) {
      seen.add(norm);
      out.push({
        id: randomUUID(),
        label: kc,
        domain: ctx.domain,
        fromOntology: true,
        depth: 0,
      });
    }
  }

  const topicWords = ctx.topic
    .split(/\s+/)
    .filter((w) => w.length > 5)
    .slice(0, 4);

  for (const w of topicWords) {
    const norm = normalizeConcept(w);
    if (seen.has(norm)) continue;
    seen.add(norm);
    out.push({
      id: randomUUID(),
      label: w,
      domain: ctx.domain,
      fromOntology: false,
      depth: 1,
    });
  }

  return out.slice(0, MAX_CONCEPTS_PER_SOURCE);
}
