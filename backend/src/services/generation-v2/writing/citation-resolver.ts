// @ts-nocheck
import type { EvidencePackCitation } from "../shared/types/evidence-pack.types";
import type { ResolvedCitation } from "../shared/types/writing.types";

export function resolveCitations(
  packCitations: EvidencePackCitation[],
  sources: Array<{ id: string; title: string; authors: string[]; year: number | null; url: string | null }>
): ResolvedCitation[] {
  const byId = new Map(sources.map((s) => [s.id, s]));
  const seen = new Set<string>();
  const out: ResolvedCitation[] = [];

  for (const c of packCitations) {
    if (seen.has(c.sourceId)) continue;
    seen.add(c.sourceId);
    const src = byId.get(c.sourceId);
    out.push({
      label: c.label,
      sourceId: c.sourceId,
      title: src?.title ?? c.title,
      authors: src?.authors ?? c.authors,
      year: src?.year ?? c.year,
      url: src?.url ?? c.url,
    });
  }

  return out;
}

export function buildCitationGuide(citations: ResolvedCitation[], maxItems = 15): string[] {
  return citations.slice(0, maxItems).map((c) => {
    const auth = c.authors.length ? `${c.authors[0]} et al.` : "Автор не указан";
    return `${c.label} ${auth} (${c.year ?? "б.г."}) — ${c.title.slice(0, 100)}`;
  });
}
