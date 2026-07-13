// @ts-nocheck
import type { IdMap } from "./normalize-utils";
import { jaccardSimilarity, normalizeText } from "./normalize-utils";
import type { EntityRecord } from "./canonical-entity-engine";

/** Resolve additional aliases via fuzzy label match within same entityType. */
export function resolveAliases(entities: EntityRecord[], baseMap: IdMap): { idMap: IdMap; extraAliases: number } {
  const idMap = new Map(baseMap);
  let extraAliases = 0;

  for (let i = 0; i < entities.length; i++) {
    for (let j = i + 1; j < entities.length; j++) {
      const a = entities[i];
      const b = entities[j];
      if (a.entityType !== b.entityType) continue;
      const sim = jaccardSimilarity(a.label, b.label);
      if (sim >= 0.72 && normalizeText(a.label) !== normalizeText(b.label)) {
        const canonicalId = idMap.get(a.id) ?? a.id;
        idMap.set(b.id, canonicalId);
        extraAliases++;
      }
    }
  }

  return { idMap, extraAliases };
}
