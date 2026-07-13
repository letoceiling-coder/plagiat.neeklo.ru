// @ts-nocheck
import type { WorkflowDecision } from "../../shared/types/research-readiness.types";
import { DEFAULT_READINESS_THRESHOLDS } from "./readiness-constants";

export interface WorkflowDecisionInput {
  readinessScore: number;
  threshold?: number;
  verifiedCount: number;
  minSources: number;
  verificationSuccessRate: number;
  avgSourceScore: number;
  sourceBalanceScore: number;
  retryAttempt: number;
}

export function decideWorkflowAction(input: WorkflowDecisionInput): WorkflowDecision {
  const threshold = input.threshold ?? DEFAULT_READINESS_THRESHOLDS.readinessMin;
  const readinessScore = input.readinessScore;

  if (readinessScore >= threshold) {
    return {
      action: "proceed",
      proceed: true,
      reason: `Research readiness ${readinessScore} ≥ threshold ${threshold}`,
      readinessScore,
      threshold,
      retryAttempt: input.retryAttempt,
    };
  }

  const lowSources = input.verifiedCount < Math.max(2, input.minSources * 0.5);
  const poorBalance = input.sourceBalanceScore < 35;
  const lowDiscoveryQuality = input.verifiedCount < input.minSources;

  if (lowSources || poorBalance || lowDiscoveryQuality) {
    return {
      action: "retry_discovery",
      proceed: false,
      reason: `Readiness ${readinessScore} < ${threshold}: insufficient sources (${input.verifiedCount}/${input.minSources}) or poor balance`,
      readinessScore,
      threshold,
      retryAttempt: input.retryAttempt,
    };
  }

  const poorVerification =
    input.verificationSuccessRate < 0.55 || input.avgSourceScore < 45;

  if (poorVerification) {
    return {
      action: "retry_verification",
      proceed: false,
      reason: `Readiness ${readinessScore} < ${threshold}: verification quality low (rate=${(input.verificationSuccessRate * 100).toFixed(0)}%, avg=${input.avgSourceScore.toFixed(0)})`,
      readinessScore,
      threshold,
      retryAttempt: input.retryAttempt,
    };
  }

  if (input.verifiedCount < input.minSources) {
    return {
      action: "retry_discovery",
      proceed: false,
      reason: `Readiness ${readinessScore} < ${threshold}: need more verified sources`,
      readinessScore,
      threshold,
      retryAttempt: input.retryAttempt,
    };
  }

  return {
    action: "retry_verification",
    proceed: false,
    reason: `Readiness ${readinessScore} < ${threshold}: re-run verification and knowledge pipeline`,
    readinessScore,
    threshold,
    retryAttempt: input.retryAttempt,
  };
}
