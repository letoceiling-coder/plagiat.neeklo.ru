// @ts-nocheck
import type { IdMap } from "./normalize-utils";
import { resolveId } from "./normalize-utils";

export interface RelationRecord {
  id: string;
  fromKind: string;
  fromId: string;
  toKind: string;
  toId: string;
  relType: string;
  weight: number;
}

function remapEndpoint(kind: string, id: string, entityMap: IdMap, conceptMap: IdMap, claimMap: IdMap): string {
  if (kind === "entity") return resolveId(id, entityMap);
  if (kind === "concept") return resolveId(id, conceptMap);
  if (kind === "claim") return resolveId(id, claimMap);
  return id;
}

/** Dedupe relations after ID remapping. */
export function normalizeRelations(
  relations: RelationRecord[],
  entityMap: IdMap,
  conceptMap: IdMap,
  claimMap: IdMap
): { relations: RelationRecord[]; deduped: number } {
  const seen = new Set<string>();
  const out: RelationRecord[] = [];
  let deduped = 0;

  for (const r of relations) {
    const fromId = remapEndpoint(r.fromKind, r.fromId, entityMap, conceptMap, claimMap);
    const toId = remapEndpoint(r.toKind, r.toId, entityMap, conceptMap, claimMap);
    const key = `${r.fromKind}:${fromId}:${r.relType}:${r.toKind}:${toId}`;
    if (seen.has(key)) {
      deduped++;
      continue;
    }
    seen.add(key);
    out.push({ ...r, fromId, toId, weight: Math.min(1, r.weight + 0.05) });
  }

  return { relations: out, deduped };
}
