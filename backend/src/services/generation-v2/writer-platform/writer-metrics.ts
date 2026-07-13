// @ts-nocheck
import type { WriterPlatformMetrics, WriterStatistics, WriterQuality } from "../shared/types/writer-platform.types";
import type { AgentId } from "../shared/types/writer-platform.types";
import { AGENT_CHAIN_ORDER, WRITER_PLATFORM_PHASE } from "./writer-platform.constants";
import { estimateChainCostUsd } from "./writer-cost-policy";
import { writerRegistry } from "./writer-registry";

export function buildStubWriterStatistics(agentsRun: number, retryCount: number, durationMs: number): WriterStatistics {
  return {
    agentsRun,
    agentsPassed: agentsRun,
    agentsFailed: 0,
    retryCount,
    revisionCount: retryCount,
    totalDurationMs: durationMs,
    phase: WRITER_PLATFORM_PHASE,
  };
}

export function buildStubWriterQuality(scores: Partial<Record<AgentId, number>>): WriterQuality {
  const s = (id: AgentId, def: number) => scores[id] ?? def;
  const overall =
    AGENT_CHAIN_ORDER.reduce((sum, id) => sum + s(id, 88), 0) / AGENT_CHAIN_ORDER.length;

  return {
    overallScore: Math.round(overall),
    reviewerScore: s("reviewer", 90),
    factScore: s("fact_checker", 92),
    citationScore: s("citation_validator", 91),
    consistencyScore: s("consistency_checker", 89),
    academicScore: s("academic_style_checker", 93),
    terminologyScore: s("terminology_checker", 90),
    humanizerScore: s("humanizer", 87),
    qualityGatePassed: overall >= 85,
    phase: WRITER_PLATFORM_PHASE,
  };
}

export function buildPlatformMetrics(sessionsTotal: number, avgDurationMs: number): WriterPlatformMetrics {
  return {
    sessionsTotal,
    agentsRegistered: writerRegistry.count(),
    contractsRegistered: writerRegistry.count() + 5,
    avgStubDurationMs: avgDurationMs,
    qualityPassRate: 1,
    retryRate: 0,
    estimatedCostUsd: estimateChainCostUsd(),
    phase: WRITER_PLATFORM_PHASE,
  };
}
