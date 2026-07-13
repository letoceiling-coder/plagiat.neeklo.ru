// @ts-nocheck
import { jaccardSimilarity, normalizeText, tokenSet } from "../../knowledge/normalization/normalize-utils";
import type { CoverageDimension } from "../../shared/types/research-readiness.types";

function objectiveHit(label: string, corpus: string): boolean {
  const norm = normalizeText(label);
  if (norm.length < 4) return corpus.includes(norm);
  if (tokenSet(corpus).has(norm)) return true;
  const words = norm.split(/\s+/).filter((w) => w.length > 3);
  if (words.length >= 2 && words.filter((w) => corpus.includes(w)).length >= Math.ceil(words.length * 0.6)) return true;
  return jaccardSimilarity(label, corpus) >= 0.3;
}

export function computeObjectiveCoverage(
  objectives: string[],
  claims: Array<{ text: string }>
): CoverageDimension {
  const corpus = claims.map((c) => c.text).join(" ").toLowerCase();
  const covered: string[] = [];
  const missing: string[] = [];

  for (const obj of objectives) {
    if (objectiveHit(obj, corpus)) covered.push(obj);
    else missing.push(obj);
  }

  const ratio = objectives.length ? covered.length / objectives.length : 1;
  return {
    label: "objective",
    ratio,
    score: Math.round(ratio * 100),
    covered,
    missing,
  };
}
