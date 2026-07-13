// @ts-nocheck
import type { IdMap } from "./normalize-utils";
import { normalizeText, pickLongestLabel } from "./normalize-utils";

export interface ConceptRecord {
  id: string;
  label: string;
  domain: string | null;
  fromOntology: boolean;
  depth: number;
}

export interface ConceptNormalizeResult {
  concepts: ConceptRecord[];
  idMap: IdMap;
  merged: number;
}

export function normalizeConcepts(concepts: ConceptRecord[]): ConceptNormalizeResult {
  const groups = new Map<string, ConceptRecord[]>();

  for (const c of concepts) {
    const key = normalizeText(c.label);
    const list = groups.get(key) ?? [];
    list.push(c);
    groups.set(key, list);
  }

  const idMap: IdMap = new Map();
  const out: ConceptRecord[] = [];
  let merged = 0;

  for (const members of groups.values()) {
    const canonical = members.sort((a, b) => Number(b.fromOntology) - Number(a.fromOntology))[0];
    const label = pickLongestLabel(members.map((m) => m.label));
    for (const m of members) {
      idMap.set(m.id, canonical.id);
      if (m.id !== canonical.id) merged++;
    }
    out.push({ ...canonical, label, depth: Math.min(...members.map((m) => m.depth)) });
  }

  return { concepts: out, idMap, merged };
}
