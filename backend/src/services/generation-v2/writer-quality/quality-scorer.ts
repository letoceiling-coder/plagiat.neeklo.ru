// @ts-nocheck
import type { GoldenBenchmarkCase, QualityDimensionScores, SectionQualityResult } from "../shared/types/writer-quality.types";
import type { WriterMvpOutput } from "../shared/types/writer-mvp.types";
import { OVERALL_PASS_THRESHOLD } from "./writer-quality.constants";
import { validateStructure, validateSectionCompleteness, validateSectionConsistency } from "./structure-validator";
import { validateCitations } from "./citation-validator";
import {
  validateLength,
  scoreTerminologyCoverage,
  scoreClaimsUsage,
  scoreEvidenceUsage,
} from "./length-validator";
import { scoreAcademicStyle, scoreCoverage } from "./academic-scorer";

export function scoreWriterOutput(
  golden: GoldenBenchmarkCase,
  output: WriterMvpOutput
): SectionQualityResult {
  const structure = validateStructure(output.generatedText, golden);
  const completeness = validateSectionCompleteness(output, golden);
  const consistency = validateSectionConsistency(output);
  const citations = validateCitations(output, golden);
  const length = validateLength(output, golden);
  const terminology = scoreTerminologyCoverage(output.generatedText, golden);
  const claims = scoreClaimsUsage(output);
  const evidence = scoreEvidenceUsage(output);
  const academic = scoreAcademicStyle(output.generatedText);
  const coverage = scoreCoverage(output.generatedText, golden.researchCard.keyConcepts);

  const scores: QualityDimensionScores = {
    structure: structure.score,
    academicStyle: academic.score,
    completeness: completeness.score,
    coverage: coverage.score,
    claimsUsage: claims.score,
    evidenceUsage: evidence.score,
    terminology: terminology.score,
    length: length.score,
    references: citations.score,
    consistency: consistency.score,
    overall: 0,
  };

  scores.overall = Math.round(
    (scores.structure * 0.12 +
      scores.academicStyle * 0.1 +
      scores.completeness * 0.12 +
      scores.coverage * 0.08 +
      scores.claimsUsage * 0.08 +
      scores.evidenceUsage * 0.08 +
      scores.terminology * 0.1 +
      scores.length * 0.12 +
      scores.references * 0.1 +
      scores.consistency * 0.1) *
      10
  ) / 10;

  const issues = [
    ...structure.issues,
    ...completeness.issues,
    ...consistency.issues,
    ...citations.issues,
    ...length.issues,
    ...terminology.issues,
    ...claims.issues,
    ...evidence.issues,
    ...academic.issues,
    ...coverage.issues,
  ];

  return {
    caseId: golden.id,
    topic: golden.topic,
    direction: golden.direction,
    sectionTitle: output.sectionTitle,
    wordCount: output.wordCount,
    scores,
    issues,
    passed: scores.overall >= OVERALL_PASS_THRESHOLD,
  };
}
