// @ts-nocheck
import type { AnalysisReport, OptimizationDecision, OptimizationDimension } from "../shared/types/adaptive-optimization.types";
import { DEFAULT_TOKEN_BUDGET } from "./adaptive-optimization.constants";
import { getBaselineSnapshot } from "./optimization-store";

function id(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function decision(
  dimension: OptimizationDimension,
  action: string,
  from: string | number | Record<string, unknown>,
  to: string | number | Record<string, unknown>,
  rationale: string,
  confidence: number,
  evidence: string[]
): OptimizationDecision {
  return {
    id: id("dec"),
    dimension,
    action,
    patch: { dimension, from, to, rationale },
    confidence,
    evidence,
    createdAt: new Date().toISOString(),
  };
}

export function generateDecisions(analysis: AnalysisReport): OptimizationDecision[] {
  const baseline = getBaselineSnapshot();
  const decisions: OptimizationDecision[] = [];

  const topPrompt = analysis.promptRanking[0];
  const currentPrompt = String(baseline.prompt ?? "writer-mvp@3C");
  if (topPrompt && topPrompt.samples >= 2 && topPrompt.label !== currentPrompt && topPrompt.score >= 70) {
    decisions.push(
      decision(
        "prompt",
        "switch_prompt",
        currentPrompt,
        topPrompt.label,
        `Prompt ranking leader (${topPrompt.score}) outperforms active prompt`,
        Math.min(0.95, 0.5 + topPrompt.samples / 20),
        [`prompt_ranking:#1=${topPrompt.label}`, `score=${topPrompt.score}`]
      )
    );
  }

  const topModel = analysis.modelRanking[0];
  const currentModel = String(baseline.model ?? "anthropic/claude-3.5-sonnet");
  if (topModel && topModel.samples >= 2 && topModel.label !== currentModel) {
    decisions.push(
      decision(
        "model",
        "switch_model",
        currentModel,
        topModel.label,
        `Model ranking leader (${topModel.score}) with avg cost $${topModel.avgCostUsd}`,
        Math.min(0.9, 0.45 + topModel.samples / 25),
        [`model_ranking:#1=${topModel.label}`, `avgCost=$${topModel.avgCostUsd}`]
      )
    );
  }

  const costTrend = analysis.costTrend;
  const recentCost = costTrend.slice(-3);
  const avgRecentCost = recentCost.length
    ? recentCost.reduce((s, p) => s + p.value, 0) / recentCost.length
    : 0;
  const tokenBudget = Number(baseline.tokenBudget ?? DEFAULT_TOKEN_BUDGET);
  if (analysis.regression.deltaCost != null && analysis.regression.deltaCost > 0 && tokenBudget > 6000) {
    const reduced = Math.max(6000, Math.round(tokenBudget * 0.9));
    decisions.push(
      decision(
        "token_budget",
        "reduce_token_budget",
        tokenBudget,
        reduced,
        "Cost trend regression — reduce token budget by 10%",
        0.72,
        [`cost_regression=$${analysis.regression.deltaCost}`, `recent_avg=$${avgRecentCost.toFixed(4)}`]
      )
    );
  }

  if (analysis.regression.deltaQuality != null && analysis.regression.deltaQuality < -1) {
    decisions.push(
      decision(
        "length_planner",
        "expand_targets",
        String(baseline.lengthPlanner ?? "default"),
        "extended-v1",
        "Quality regression — expand length planner targets",
        0.68,
        [`quality_regression=${analysis.regression.deltaQuality}`]
      )
    );
  }

  const weakTopics = analysis.topicStatistics.filter((t) => t.avgQuality != null && t.avgQuality < 68);
  if (weakTopics.length >= 2) {
    decisions.push(
      decision(
        "context_compression",
        "relax_compression",
        String(baseline.contextCompression ?? "standard"),
        "light",
        `${weakTopics.length} weak topics — preserve more context in writer input`,
        0.65,
        weakTopics.slice(0, 3).map((t) => `topic:${t.topic.slice(0, 30)} q=${t.avgQuality}`)
      )
    );
  }

  if (analysis.promptRanking.some((p) => p.label.includes("citation") || p.score < 72)) {
    decisions.push(
      decision(
        "citation_strategy",
        "strengthen_citations",
        String(baseline.citationStrategy ?? "gost-max-3"),
        "gost-max-5",
        "Citation dimension underperforming in rankings",
        0.6,
        ["quality_trend:citations"]
      )
    );
  }

  const lowTermTopics = analysis.topicStatistics.filter((t) => t.avgQuality != null && t.avgQuality < 72);
  if (lowTermTopics.length) {
    decisions.push(
      decision(
        "terminology_strategy",
        "strict_terminology",
        String(baseline.terminologyStrategy ?? "domain-strict"),
        "domain-ultra-strict",
        "Topic statistics show terminology gaps",
        0.62,
        [`weak_topics=${lowTermTopics.length}`]
      )
    );
  }

  if (analysis.regression.deltaQuality != null && analysis.regression.deltaQuality < 0) {
    decisions.push(
      decision(
        "academic_style_strategy",
        "formal_plus",
        String(baseline.academicStyleStrategy ?? "formal-vkr"),
        "formal-vkr-plus",
        "Academic style boost to counter quality regression",
        0.64,
        [`quality_delta=${analysis.regression.deltaQuality}`]
      )
    );
  }

  return decisions.sort((a, b) => b.confidence - a.confidence).slice(0, 8);
}
