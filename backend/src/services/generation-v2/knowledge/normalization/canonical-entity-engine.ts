// @ts-nocheck
import type { IdMap } from "./normalize-utils";
import { normalizeText, pickLongestLabel } from "./normalize-utils";

export interface EntityRecord {
  id: string;
  label: string;
  entityType: string;
  aliases: string[];
}

export interface CanonicalEntityResult {
  entities: EntityRecord[];
  idMap: IdMap;
  canonicalCount: number;
  aliasCount: number;
  aliasRecords: Array<{ canonicalId: string; alias: string; entityId: string }>;
}

/** Merge entities by type + normalized label → canonical entity + aliases. */
export function buildCanonicalEntities(entities: EntityRecord[]): CanonicalEntityResult {
  const groups = new Map<string, EntityRecord[]>();

  for (const e of entities) {
    const key = `${e.entityType}::${normalizeText(e.label)}`;
    const list = groups.get(key) ?? [];
    list.push(e);
    groups.set(key, list);
  }

  const idMap: IdMap = new Map();
  const out: EntityRecord[] = [];
  const aliasRecords: CanonicalEntityResult["aliasRecords"] = [];
  let aliasCount = 0;

  for (const members of groups.values()) {
    const canonical = members[0];
    const canonicalLabel = pickLongestLabel(members.map((m) => m.label));
    const aliases = new Set<string>();

    for (const m of members) {
      idMap.set(m.id, canonical.id);
      if (m.label !== canonicalLabel) aliases.add(m.label);
      for (const a of m.aliases) aliases.add(a);
    }

    aliasCount += aliases.size;
    for (const alias of aliases) {
      aliasRecords.push({ canonicalId: canonical.id, alias, entityId: canonical.id });
    }

    out.push({
      ...canonical,
      label: canonicalLabel,
      aliases: [...aliases],
    });
  }

  return {
    entities: out,
    idMap,
    canonicalCount: out.length,
    aliasCount,
    aliasRecords,
  };
}
