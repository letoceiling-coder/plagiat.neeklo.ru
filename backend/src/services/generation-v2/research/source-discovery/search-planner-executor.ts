// @ts-nocheck
import { env } from "../../../../config/env";
import { logger } from "../../../../lib/logger";
import type { SourceCandidate } from "../../../generation/types";
import type { SearchPlan } from "../../shared/types/research.types";
import type { PassStat, ScoredSourceCandidate, SourceDiscoverySummary } from "../../shared/types/sources.types";
import { resolveProvidersForPass, type V2SearchContext } from "../../adapters/source-providers.adapter";
import { deduplicateCandidates } from "./deduplication";
import { applyBlocklist } from "./blocklist";
import { filterByRelevance, computeDiscoveryScore } from "./source-score";
import { rankCandidates } from "./source-ranking";
import { isMockMode, buildMockSearchCandidates } from "./discovery-mock";

const CALL_TIMEOUT_MS = 12_000;

async function withTimeout<T>(promise: Promise<T>, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), CALL_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export interface SearchPlannerExecutionInput {
  projectId: string;
  topic: string;
  domain: string;
  searchPlan: SearchPlan;
  companyQuery?: string;
}

export interface SearchPlannerExecutionResult {
  candidates: ScoredSourceCandidate[];
  passStats: PassStat[];
  summary: SourceDiscoverySummary;
}

/** Execute SearchPlan passes — multi-pass search, no verification. */
export async function executeSearchPlan(
  input: SearchPlannerExecutionInput
): Promise<SearchPlannerExecutionResult> {
  const started = Date.now();
  const pool: SourceCandidate[] = [];
  const passStats: PassStat[] = [];

  const passes = [...input.searchPlan.passes].sort((a, b) => a.priority - b.priority);
  const maxPasses = input.searchPlan.stopConditions.maxPasses ?? passes.length;
  const targetPool = input.searchPlan.stopConditions.minVerifiedSources + 20;

  for (const pass of passes.slice(0, maxPasses)) {
    const passStart = Date.now();
    const before = pool.length;
    const providers = resolveProvidersForPass(pass.id, input.domain, pass.providers);
    const providerIds = providers.map((p) => p.id);

    if (isMockMode()) {
      pool.push(...buildMockSearchCandidates(pass.queries, pass.id, pass.limit));
    } else {
      for (const query of pass.queries) {
        const ctx: V2SearchContext = {
          topic: query,
          domain: input.domain,
          yearMin: env.genSourceYearMin,
          yearMax: env.genSourceYearMax,
          limit: pass.limit,
        };
        for (const provider of providers) {
          try {
            const found = await withTimeout(provider.search(ctx), []);
            pool.push(...found);
          } catch (e) {
            logger.warn(
              `[gen-v2] discovery ${provider.id} pass=${pass.id}: ${e instanceof Error ? e.message : e}`
            );
          }
        }
      }
    }

    passStats.push({
      passId: pass.id,
      priority: pass.priority,
      queriesRun: pass.queries.length,
      candidatesFound: pool.length - before,
      newCandidates: pool.length - before,
      durationMs: Date.now() - passStart,
      providers: providerIds,
    });

    if (pool.length >= targetPool) break;
  }

  let deduped = deduplicateCandidates(pool);
  const afterDedup = deduped.length;
  deduped = applyBlocklist(deduped, input.topic);
  const afterBlocklist = deduped.length;
  deduped = filterByRelevance(deduped, input.topic);

  const ranked = rankCandidates(deduped, {
    topic: input.topic,
    domain: input.domain,
    companyQuery: input.companyQuery,
  });

  const avgScore =
    ranked.length > 0
      ? Math.round(ranked.reduce((s, c) => s + c.discoveryScore, 0) / ranked.length)
      : 0;

  const summary: SourceDiscoverySummary = {
    totalCandidates: pool.length,
    afterDedup,
    afterBlocklist,
    ranked: ranked.length,
    avgScore,
    durationMs: Date.now() - started,
    passStats,
  };

  return { candidates: ranked, passStats, summary };
}

/** Quality metric: share of top-N with score >= threshold. */
export function rankingQualityMetrics(candidates: ScoredSourceCandidate[], topN = 40): {
  topN: number;
  aboveThreshold: number;
  threshold: number;
  qualityRatio: number;
} {
  const threshold = 40;
  const top = candidates.slice(0, topN);
  const aboveThreshold = top.filter((c) => c.discoveryScore >= threshold).length;
  return {
    topN: top.length,
    aboveThreshold,
    threshold,
    qualityRatio: top.length ? aboveThreshold / top.length : 0,
  };
}

// re-export for tests
export { computeDiscoveryScore };
