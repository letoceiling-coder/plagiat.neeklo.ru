// @ts-nocheck
/** Shared text normalization for Knowledge Normalization 1C.2. */
export function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenSet(s: string): Set<string> {
  return new Set(normalizeText(s).split(" ").filter((w) => w.length > 3));
}

export function jaccardSimilarity(a: string, b: string): number {
  const sa = tokenSet(a);
  const sb = tokenSet(b);
  if (!sa.size || !sb.size) return 0;
  let inter = 0;
  for (const w of sa) if (sb.has(w)) inter++;
  return inter / (sa.size + sb.size - inter);
}

export function pickLongestLabel(labels: string[]): string {
  return labels.reduce((best, cur) => (cur.length > best.length ? cur : best), labels[0] ?? "");
}

export type IdMap = Map<string, string>;

export function resolveId(id: string, map: IdMap): string {
  let cur = id;
  const seen = new Set<string>();
  while (map.has(cur) && map.get(cur) !== cur) {
    if (seen.has(cur)) break;
    seen.add(cur);
    cur = map.get(cur)!;
  }
  return cur;
}
