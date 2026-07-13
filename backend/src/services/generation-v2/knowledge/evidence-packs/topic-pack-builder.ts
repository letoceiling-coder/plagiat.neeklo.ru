// @ts-nocheck
import { randomUUID } from "crypto";
import type { EvidencePackV2, PackBuildContext } from "../../shared/types/evidence-pack.types";
import { analyzeCoverage } from "./coverage-analysis";

export function buildTopicEvidencePack(ctx: PackBuildContext, sourcePacks: EvidencePackV2[]): EvidencePackV2 {
  const claims = sourcePacks
    .flatMap((p) => p.claims)
    .sort((a, b) => b.rankScore - a.rankScore)
    .slice(0, 12);
  const evidence = sourcePacks
    .flatMap((p) => p.evidence)
    .sort((a, b) => b.rankScore - a.rankScore)
    .slice(0, 12);
  const entities = sourcePacks
    .flatMap((p) => p.entities)
    .filter((e, i, arr) => arr.findIndex((x) => x.id === e.id) === i)
    .slice(0, 15);
  const concepts = sourcePacks
    .flatMap((p) => p.concepts)
    .filter((c, i, arr) => arr.findIndex((x) => x.id === c.id) === i)
    .slice(0, 10);
  const relations = sourcePacks.flatMap((p) => p.relations).slice(0, 25);
  const citations = sourcePacks.flatMap((p) => p.citations).slice(0, 20);

  const summary =
    sourcePacks.length > 0
      ? `Topic pack: ${sourcePacks.length} sources, ${claims.length} top claims по теме «${ctx.topic.slice(0, 80)}»`
      : ctx.topic;

  const coverage = analyzeCoverage(ctx.keyConcepts, claims, concepts);
  const avgConf = claims.length ? claims.reduce((s, c) => s + c.confidence, 0) / claims.length : 0;
  const rankedScore = claims.length ? claims.reduce((s, c) => s + c.rankScore, 0) / claims.length : 0;

  return {
    id: randomUUID(),
    projectId: ctx.projectId,
    packType: "topic",
    packKey: "topic",
    topic: ctx.topic,
    summary,
    claims,
    evidence,
    entities,
    concepts,
    relations,
    citations,
    confidence: Math.round(avgConf * 1000) / 1000,
    coverage: Math.round(coverage.ratio * 1000) / 1000,
    rankedScore: Math.round(rankedScore * 1000) / 1000,
    metadata: { phase: "1C.3", builtAt: new Date().toISOString() },
  };
}
