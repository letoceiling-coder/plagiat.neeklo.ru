// @ts-nocheck
import { randomUUID } from "crypto";
import type {
  EvidencePackCitation,
  EvidencePackV2,
  PackBuildContext,
} from "../../shared/types/evidence-pack.types";
import { rankClaims, rankEvidenceScore } from "./evidence-ranking";
import { analyzeCoverage } from "./coverage-analysis";

export interface SourcePackInput {
  sourceId: string;
  sourceTitle: string;
  authors: string[];
  year: number | null;
  url: string | null;
  sourceScore: number;
  summary: string;
  claims: Array<{ id: string; text: string; type: string; confidence: number; sourceId: string | null }>;
  evidence: Array<{ id: string; claimId: string; sourceId: string; excerpt: string; matchScore: number; matchMethod: string }>;
  entities: Array<{ id: string; label: string; entityType: string }>;
  concepts: Array<{ id: string; label: string; domain: string | null }>;
  relations: Array<{ id: string; fromKind: string; fromId: string; toKind: string; toId: string; relType: string; weight: number }>;
}

function buildCitation(input: SourcePackInput): EvidencePackCitation {
  const authorLabel = input.authors.length ? input.authors[0] : "Б.а.";
  const year = input.year ?? "б.г.";
  return {
    label: `${authorLabel}, ${year}`,
    sourceId: input.sourceId,
    title: input.sourceTitle,
    authors: input.authors,
    year: input.year,
    url: input.url,
  };
}

export function buildSourceEvidencePack(ctx: PackBuildContext, input: SourcePackInput): EvidencePackV2 {
  const rankedClaims = rankClaims(ctx.topic, input.claims, input.sourceScore).slice(0, 8);
  const claimIds = new Set(rankedClaims.map((c) => c.id));

  const evidence = input.evidence
    .filter((e) => claimIds.has(e.claimId))
    .map((e) => {
      const claim = rankedClaims.find((c) => c.id === e.claimId);
      return {
        id: e.id,
        claimId: e.claimId,
        sourceId: e.sourceId,
        excerpt: e.excerpt.slice(0, 700),
        matchScore: e.matchScore,
        matchMethod: e.matchMethod,
        rankScore: rankEvidenceScore({
          topic: ctx.topic,
          claimText: claim?.text ?? "",
          excerpt: e.excerpt,
          matchScore: e.matchScore,
          sourceScore: input.sourceScore,
          claimConfidence: claim?.confidence ?? 0.5,
        }),
      };
    })
    .sort((a, b) => b.rankScore - a.rankScore)
    .slice(0, 8);

  const coverage = analyzeCoverage(ctx.keyConcepts, rankedClaims, input.concepts);
  const avgConf = rankedClaims.length ? rankedClaims.reduce((s, c) => s + c.confidence, 0) / rankedClaims.length : 0;
  const rankedScore = evidence.length ? evidence.reduce((s, e) => s + e.rankScore, 0) / evidence.length : avgConf;

  const relatedEntityIds = new Set<string>();
  const relatedConceptIds = new Set<string>();
  for (const r of input.relations) {
    if (r.fromKind === "entity") relatedEntityIds.add(r.fromId);
    if (r.toKind === "entity") relatedEntityIds.add(r.toId);
    if (r.fromKind === "concept") relatedConceptIds.add(r.fromId);
    if (r.toKind === "concept") relatedConceptIds.add(r.toId);
  }

  return {
    id: randomUUID(),
    projectId: ctx.projectId,
    packType: "source",
    packKey: input.sourceId,
    topic: ctx.topic,
    summary: input.summary,
    claims: rankedClaims.map((c) => ({
      id: c.id,
      text: c.text,
      type: c.type,
      confidence: c.confidence,
      rankScore: c.rankScore,
    })),
    evidence,
    entities: input.entities.filter((e) => relatedEntityIds.has(e.id) || input.entities.length <= 8).slice(0, 12),
    concepts: input.concepts.filter((c) => relatedConceptIds.has(c.id) || input.concepts.length <= 6).slice(0, 8),
    relations: input.relations.slice(0, 20),
    citations: [buildCitation(input)],
    confidence: Math.round(avgConf * 1000) / 1000,
    coverage: Math.round(coverage.ratio * 1000) / 1000,
    rankedScore: Math.round(rankedScore * 1000) / 1000,
    metadata: { phase: "1C.3", builtAt: new Date().toISOString(), sourceId: input.sourceId },
  };
}
