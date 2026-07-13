// @ts-nocheck
import { randomUUID } from "crypto";
import type { KnowledgeEntity, SourceIngestInput } from "../../shared/types/knowledge.types";
import { LAW_PATTERNS, MAX_ENTITIES_PER_SOURCE, ORG_SUFFIXES } from "../knowledge-constants";

function pushUnique(
  out: KnowledgeEntity[],
  seen: Set<string>,
  label: string,
  entityType: KnowledgeEntity["entityType"],
  aliases: string[] = []
) {
  const key = label.toLowerCase().trim();
  if (!key || key.length < 2 || seen.has(key)) return;
  seen.add(key);
  out.push({ id: randomUUID(), label: label.trim(), entityType, aliases });
}

export function extractEntities(source: SourceIngestInput, excerpt: string): KnowledgeEntity[] {
  const out: KnowledgeEntity[] = [];
  const seen = new Set<string>();

  for (const author of source.authors) {
    pushUnique(out, seen, author, "person");
  }

  if (source.publisher) {
    pushUnique(out, seen, source.publisher, "organization");
  }

  for (const pattern of LAW_PATTERNS) {
    const matches = excerpt.match(pattern) ?? [];
    for (const m of matches.slice(0, 3)) {
      pushUnique(out, seen, m.trim(), "law");
    }
  }

  for (const m of excerpt.match(ORG_SUFFIXES) ?? []) {
    pushUnique(out, seen, m.trim(), "organization");
  }

  const techTerms = excerpt.match(/\b(?:API|CRM|ERP|SAP|SQL|Python|JavaScript|blockchain|AI|ИИ)\b/gi) ?? [];
  for (const t of techTerms.slice(0, 4)) {
    pushUnique(out, seen, t, "technology");
  }

  const metrics = excerpt.match(/\b(?:ROI|KPI|EBITDA|NPV|IRR|ROI)\b/gi) ?? [];
  for (const m of metrics) {
    pushUnique(out, seen, m.toUpperCase(), "metric");
  }

  const capPhrases = excerpt.match(/\b[А-ЯA-Z][а-яa-z]+(?:\s+[А-ЯA-Z][а-яa-z]+){1,2}\b/g) ?? [];
  for (const p of capPhrases.slice(0, 5)) {
    if (p.length > 6 && !source.authors.includes(p)) {
      pushUnique(out, seen, p, "concept");
    }
  }

  return out.slice(0, MAX_ENTITIES_PER_SOURCE);
}
