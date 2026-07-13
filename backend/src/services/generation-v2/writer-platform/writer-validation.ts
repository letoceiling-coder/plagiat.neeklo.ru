// @ts-nocheck
import type { AgentValidationRule, WriterValidationReport } from "../shared/types/writer-platform.types";
import type { AgentId } from "../shared/types/writer-platform.types";
import { AGENT_CONTRACTS } from "./writer-contract";
import { validateCostCap, estimateChainCostUsd } from "./writer-cost-policy";
import { AGENT_CHAIN_ORDER } from "./writer-platform.constants";

export function getAgentValidationRules(agentId: AgentId): AgentValidationRule[] {
  return AGENT_CONTRACTS.find((a) => a.agentId === agentId)?.validationRules ?? [];
}

export function validateWriterPlatformArchitecture(): WriterValidationReport {
  const errors: AgentValidationRule[] = [];
  const warnings: AgentValidationRule[] = [];

  if (AGENT_CONTRACTS.length !== AGENT_CHAIN_ORDER.length) {
    errors.push({
      code: "CHAIN_CONTRACT_MISMATCH",
      message: "Agent contracts count must match chain order",
      severity: "error",
    });
  }

  if (!validateCostCap(estimateChainCostUsd())) {
    warnings.push({
      code: "COST_CAP_WARNING",
      message: `Estimated chain cost exceeds cap`,
      severity: "warning",
    });
  }

  for (const c of AGENT_CONTRACTS) {
    if (c.costPolicy.billable) {
      warnings.push({
        code: "BILLABLE_IN_2E",
        message: `${c.agentId} marked billable in architecture phase`,
        severity: "warning",
      });
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    checkedAt: new Date().toISOString(),
  };
}

export function validateAgentStubOutput(score: number): AgentValidationRule[] {
  const issues: AgentValidationRule[] = [];
  if (score < 0 || score > 100) {
    issues.push({ code: "SCORE_RANGE", message: "Score out of range", severity: "error" });
  }
  return issues;
}
