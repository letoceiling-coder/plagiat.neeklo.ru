// @ts-nocheck
import { randomUUID } from "crypto";
import type { EvidencePackV2, PackBuildContext } from "../../shared/types/evidence-pack.types";
import { jaccardSimilarity } from "../normalization/normalize-utils";
import { analyzeCoverage } from "./coverage-analysis";

const CHAPTER_THEMES: Array<{ num: number; title: string; keywords: RegExp }> = [
  { num: 1, title: "Теоретические основы", keywords: /теори|метод|понят|концеп|определ|классиф/i },
  { num: 2, title: "Анализ и исследование", keywords: /анализ|исследован|фактор|проблем|состоян|объект|практик/i },
  { num: 3, title: "Рекомендации и совершенствование", keywords: /рекоменд|совершенств|мероприят|перспект|эффектив|разработ/i },
];

function matchesChapter(text: string, keywords: RegExp, chapterNum: number): boolean {
  if (keywords.test(text)) return true;
  if (chapterNum === 2 && /цифров|управлен|эконом/i.test(text)) return true;
  return false;
}

export function buildChapterEvidencePacks(ctx: PackBuildContext, sourcePacks: EvidencePackV2[]): EvidencePackV2[] {
  return CHAPTER_THEMES.map(({ num, title, keywords }) => {
    const chapterTopic = `${ctx.topic} — Глава ${num}: ${title}`;

    const claims = sourcePacks
      .flatMap((p) => p.claims)
      .filter((c) => matchesChapter(c.text, keywords, num) || jaccardSimilarity(c.text, title) >= 0.2)
      .sort((a, b) => b.rankScore - a.rankScore)
      .slice(0, 8);

    const claimIds = new Set(claims.map((c) => c.id));
    const evidence = sourcePacks
      .flatMap((p) => p.evidence)
      .filter((e) => claimIds.has(e.claimId))
      .sort((a, b) => b.rankScore - a.rankScore)
      .slice(0, 8);

    const entities = sourcePacks
      .flatMap((p) => p.entities)
      .filter((e, i, arr) => arr.findIndex((x) => x.id === e.id) === i)
      .slice(0, 8);
    const concepts = sourcePacks
      .flatMap((p) => p.concepts)
      .filter((c) => matchesChapter(c.label, keywords, num))
      .slice(0, 6);
    const relations = sourcePacks.flatMap((p) => p.relations).slice(0, 12);
    const citations = sourcePacks.flatMap((p) => p.citations).slice(0, 10);

    const coverage = analyzeCoverage(ctx.keyConcepts, claims, concepts);
    const avgConf = claims.length ? claims.reduce((s, c) => s + c.confidence, 0) / claims.length : 0.4;
    const rankedScore = claims.length ? claims.reduce((s, c) => s + c.rankScore, 0) / claims.length : 0.35;

    return {
      id: randomUUID(),
      projectId: ctx.projectId,
      packType: "chapter",
      packKey: `chapter-${num}`,
      topic: chapterTopic,
      summary: `${title}. Claims: ${claims.length}, evidence: ${evidence.length}.`,
      claims,
      evidence,
      entities,
      concepts,
      relations,
      citations,
      confidence: Math.round(avgConf * 1000) / 1000,
      coverage: Math.round(coverage.ratio * 1000) / 1000,
      rankedScore: Math.round(rankedScore * 1000) / 1000,
      metadata: { phase: "1C.3", builtAt: new Date().toISOString(), chapterNum: num },
    };
  });
}
