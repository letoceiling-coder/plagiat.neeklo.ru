// @ts-nocheck
import type { ResearchReadinessReport } from "../../shared/types/research-readiness.types";

export function formatResearchReportMarkdown(report: ResearchReadinessReport): string {
  const lines: string[] = [
    `# Research Readiness Report`,
    ``,
    `**Project:** ${report.projectId}`,
    `**Topic:** ${report.topic}`,
    `**Score:** ${report.readinessScore} / 100 (threshold ${report.threshold})`,
    `**Status:** ${report.passed ? "PASSED" : "NEEDS WORK"}`,
    `**Decision:** ${report.decision.action} — ${report.decision.reason}`,
    ``,
    `## Coverage`,
    `- Task coverage: ${report.metrics.taskCoverage}%`,
    `- Objective coverage: ${report.metrics.objectiveCoverage}%`,
    `- Evidence coverage: ${report.metrics.evidenceCoverage}%`,
    `- Citation coverage: ${report.metrics.citationCoverage}%`,
    ``,
    `## Quality`,
    `- Evidence diversity: ${report.metrics.evidenceDiversity}`,
    `- Source balance: ${report.metrics.sourceBalance}`,
    `- Chapter readiness avg: ${report.metrics.chapterReadinessAvg}`,
    `- Research completeness: ${report.metrics.researchCompleteness}`,
    ``,
    `## Chapter Readiness`,
  ];

  for (const ch of report.chapterReadiness) {
    lines.push(`- Ch.${ch.chapterNum} ${ch.packKey}: ${ch.score} (${ch.ready ? "ready" : "not ready"})`);
  }

  if (report.missingEvidence.length) {
    lines.push(``, `## Missing Evidence (${report.missingEvidence.length})`);
    for (const m of report.missingEvidence.slice(0, 15)) {
      lines.push(`- [${m.kind}] ${m.label.slice(0, 80)} — ${m.reason}`);
    }
  }

  if (report.sourceBalance.underrepresented.length) {
    lines.push(``, `## Underrepresented Sources`);
    for (const s of report.sourceBalance.underrepresented.slice(0, 8)) {
      lines.push(`- ${s.title.slice(0, 60)} (${(s.share * 100).toFixed(0)}%)`);
    }
  }

  return lines.join("\n");
}

export function buildResearchReportSummary(report: ResearchReadinessReport) {
  return {
    readinessScore: report.readinessScore,
    passed: report.passed,
    decision: report.decision.action,
    missingCount: report.missingEvidence.length,
    chapterReady: report.chapterReadiness.filter((c) => c.ready).length,
    chapterTotal: report.chapterReadiness.length,
    generatedAt: report.generatedAt,
  };
}
