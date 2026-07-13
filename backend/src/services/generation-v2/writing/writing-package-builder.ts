// @ts-nocheck
import { randomUUID } from "crypto";
import type { ChapterPlanV2, SectionPlan } from "../shared/types/planning.types";
import type { EvidencePackV2 } from "../shared/types/evidence-pack.types";
import type {
  ChapterWritingPackage,
  ProjectMemorySlice,
  SectionMemorySlice,
  WritingLoadContext,
  WritingPackage,
  WritingPreparationResult,
} from "../shared/types/writing.types";
import { buildCardBrief } from "./writing-context-builder";
import { resolveCitations } from "./citation-resolver";
import { packPrompt } from "./prompt-packing";
import { truncateToTokens, compressTextList } from "./context-compression";
import { computeTokenBudget, scoreSectionReadiness } from "./section-readiness";
import { assessWritingReadiness, finalizeReadiness } from "./writing-readiness";
import { validateWritingPackages } from "./writing-validation";
import { buildWritingMetrics } from "./writing-metrics";
import { SECTION_PRIORITY, TOKEN_BUDGET_ALLOCATION } from "./writing-constants";

function findChapterPack(ctx: WritingLoadContext, chapterNum: number): EvidencePackV2 | null {
  return (
    ctx.evidencePacks.find((p) => p.packType === "chapter" && p.metadata.chapterNum === chapterNum) ??
    ctx.evidencePacks.find((p) => p.packKey === `chapter-${chapterNum}`) ??
    null
  );
}

function buildProjectMemorySlice(ctx: WritingLoadContext): ProjectMemorySlice {
  const mem = ctx.projectMemoryJson;
  const metrics = mem.planningMetrics as { outlineVersion?: number } | undefined;
  return {
    rollingSummary: truncateToTokens(
      `Topic: ${ctx.topic}. Chapters planned: ${ctx.chapterPlans.length}. Domain: ${ctx.domain ?? "general"}.`,
      200
    ),
    glossary: Object.fromEntries((Array.isArray(ctx.card.keyConcepts) ? ctx.card.keyConcepts : []).slice(0, 8).map((k) => [k, k])),
    outlineVersion: metrics?.outlineVersion ?? ctx.outline?.version ?? 1,
    topic: ctx.topic,
  };
}

function pickClaimsForSection(
  sectionPlan: SectionPlan | null,
  chapterPack: EvidencePackV2 | null,
  ctx: WritingLoadContext,
  maxTokens: number
) {
  const fromPack = chapterPack?.claims ?? [];
  const texts = new Set(sectionPlan?.expectedClaims ?? []);
  const matched = fromPack.filter((c) => texts.size === 0 || [...texts].some((t) => c.text.includes(t.slice(0, 20))));
  const pool = matched.length ? matched : fromPack.slice(0, 6);
  return compressTextList(
    pool.map((c) => c.text),
    maxTokens
  ).map((text, i) => {
    const src = pool.find((c) => c.text === text) ?? pool[i];
    return { id: src?.id ?? randomUUID(), text, type: src?.type, confidence: src?.confidence };
  });
}

function pickEvidenceForClaims(
  claimIds: Set<string>,
  chapterPack: EvidencePackV2 | null,
  ctx: WritingLoadContext,
  maxTokens: number
) {
  const fromPack = chapterPack?.evidence.filter((e) => claimIds.has(e.claimId)) ?? [];
  const pool = fromPack.length ? fromPack : ctx.evidence.slice(0, 8);
  return compressTextList(
    pool.map((e) => e.excerpt),
    maxTokens
  ).map((excerpt, i) => {
    const src = pool.find((e) => e.excerpt === excerpt) ?? pool[i]!;
    return {
      id: src.id,
      claimId: src.claimId,
      sourceId: src.sourceId,
      excerpt: truncateToTokens(excerpt, 80),
      rankScore: "rankScore" in src ? (src as { rankScore?: number }).rankScore : undefined,
    };
  });
}

export function buildSectionWritingPackage(input: {
  ctx: WritingLoadContext;
  sectionRow: WritingLoadContext["sections"][number];
  chapterPlan: ChapterPlanV2 | null;
  sectionPlan: SectionPlan | null;
  chapterPack: EvidencePackV2 | null;
  topicPack: EvidencePackV2 | null;
}): WritingPackage {
  const { ctx, sectionRow, chapterPlan, sectionPlan, chapterPack, topicPack } = input;
  const cardBrief = buildCardBrief(ctx.card);
  const packs = [chapterPack, topicPack].filter(Boolean) as EvidencePackV2[];
  const claims = pickClaimsForSection(sectionPlan, chapterPack, ctx, TOKEN_BUDGET_ALLOCATION.claims);
  const claimIds = new Set(claims.map((c) => c.id));
  const evidence = pickEvidenceForClaims(claimIds, chapterPack, ctx, TOKEN_BUDGET_ALLOCATION.evidence);

  const entities = (chapterPack?.entities ?? ctx.entities).slice(0, 8).map((e) => ({
    id: e.id,
    label: e.label,
    entityType: "entityType" in e ? (e as { entityType?: string }).entityType : undefined,
  }));
  const concepts = (chapterPack?.concepts ?? ctx.concepts).slice(0, 6).map((c) => ({ id: c.id, label: c.label }));

  const citations = resolveCitations(
    chapterPack?.citations ?? topicPack?.citations ?? [],
    ctx.sources
  );

  const sectionMemory: SectionMemorySlice = {
    sectionId: sectionRow.id,
    title: sectionRow.title,
    goal: sectionPlan?.goal ?? sectionRow.title,
    scope: sectionPlan?.scope ?? ctx.topic,
    expectedConclusion: sectionPlan?.expectedConclusion ?? "",
    terminology: chapterPlan?.expectedTerminology ?? ctx.card.keyConcepts.slice(0, 5),
    chapterNum: sectionRow.chapterNum,
    sectionNum: sectionRow.sectionNum,
  };

  const researchMemorySlice = {
    taxonomy: ctx.researchMemory.taxonomy,
    searchPlan: ctx.researchMemory.searchPlan,
    evidencePackStats: ctx.researchMemory.evidencePackStats,
    researchReadinessMetrics: ctx.researchMemory.researchReadinessMetrics,
  };

  const contextSummary = truncateToTokens(
    [
      sectionRow.title,
      sectionPlan?.goal,
      `Claims: ${claims.length}, Evidence: ${evidence.length}`,
      chapterPlan ? `Chapter ${chapterPlan.chapterNum}: ${chapterPlan.goal}` : "",
    ]
      .filter(Boolean)
      .join(". "),
    TOKEN_BUDGET_ALLOCATION.contextSummary
  );

  const priority =
    (sectionRow.chapterNum ?? 0) * 10 +
    (sectionRow.sectionNum ?? 0) +
    (SECTION_PRIORITY[sectionRow.kind] ?? 50);

  const promptPack = packPrompt({
    cardBrief,
    chapterPlan,
    sectionPlan,
    evidenceExcerpts: evidence.map((e) => e.excerpt),
    citations,
    constraints: chapterPlan?.constraints ?? [],
  });

  const basePkg: Omit<WritingPackage, "tokenBudget" | "sizeBytes"> = {
    id: randomUUID(),
    projectId: ctx.projectId,
    sectionId: sectionRow.id,
    chapterNum: sectionRow.chapterNum,
    sectionNum: sectionRow.sectionNum,
    kind: sectionRow.kind,
    priority,
    researchCard: cardBrief,
    knowledgeGraph: ctx.graph,
    evidencePacks: packs,
    chapterPlan,
    sectionPlan,
    claims,
    evidence,
    entities,
    concepts,
    citations,
    projectMemory: buildProjectMemorySlice(ctx),
    researchMemory: researchMemorySlice,
    sectionMemory,
    contextSummary,
    promptPack,
    phase: "2B",
    builtAt: new Date().toISOString(),
  };

  const tokenBudget = computeTokenBudget(basePkg);
  const pkg: WritingPackage = {
    ...basePkg,
    tokenBudget,
    sizeBytes: JSON.stringify({ ...basePkg, tokenBudget }).length,
  };

  return pkg;
}

export function buildChapterWritingPackages(ctx: WritingLoadContext): ChapterWritingPackage[] {
  const topicPack = ctx.evidencePacks.find((p) => p.packType === "topic") ?? null;

  return ctx.chapterPlans.map((chapterPlan) => {
    const chapterPack = findChapterPack(ctx, chapterPlan.chapterNum);
    const sectionRows = ctx.sections.filter(
      (s) => s.kind === "section" && s.chapterNum === chapterPlan.chapterNum
    );

    const sections = sectionRows.map((row) => {
      const sectionPlan =
        row.memorySnapshot ??
        chapterPlan.sections.find((sp) => sp.sectionNum === `${chapterPlan.chapterNum}.${row.sectionNum}`) ??
        null;
      return buildSectionWritingPackage({
        ctx,
        sectionRow: row,
        chapterPlan,
        sectionPlan,
        chapterPack,
        topicPack,
      });
    });

    const tokenUsed = sections.reduce((s, p) => s + p.tokenBudget.used, 0);
    const sizeBytes = sections.reduce((s, p) => s + p.sizeBytes, 0);
    const readinessScores = sections.map((p) => scoreSectionReadiness(p, p.sectionPlan).score);
    const readinessScore = readinessScores.length
      ? Math.round(readinessScores.reduce((a, b) => a + b, 0) / readinessScores.length)
      : chapterPlan.readinessScore;

    return {
      chapterNum: chapterPlan.chapterNum,
      title: chapterPlan.title,
      chapterPlan,
      evidencePack: chapterPack,
      sections,
      contextSummary: truncateToTokens(
        `${chapterPlan.title}. ${chapterPlan.goal}. Sections: ${sections.length}.`,
        100
      ),
      tokenBudget: {
        total: sections.length * 7000,
        used: tokenUsed,
        remaining: Math.max(0, sections.length * 7000 - tokenUsed),
        maxOutput: 8192 * sections.length,
        breakdown: sections[0]?.tokenBudget.breakdown ?? {
          cardBrief: 0,
          chapterPlan: 0,
          sectionPlan: 0,
          claims: 0,
          evidence: 0,
          entities: 0,
          concepts: 0,
          citations: 0,
          memories: 0,
          contextSummary: 0,
          other: 0,
        },
      },
      priority: chapterPlan.chapterNum * 10,
      readinessScore,
      sizeBytes,
    };
  });
}

export function runWritingPreparation(ctx: WritingLoadContext): WritingPreparationResult {
  const started = Date.now();
  const baseReadiness = assessWritingReadiness(ctx);
  const chapterPackages = buildChapterWritingPackages(ctx);

  const sectionScores = chapterPackages.flatMap((ch) =>
    ch.sections.map((s) => scoreSectionReadiness(s, s.sectionPlan).score)
  );
  const readiness = finalizeReadiness(baseReadiness, sectionScores);
  const validation = validateWritingPackages(chapterPackages);
  const metrics = buildWritingMetrics(chapterPackages, readiness, validation, Date.now() - started);

  return { readiness, chapterPackages, metrics, validation };
}
