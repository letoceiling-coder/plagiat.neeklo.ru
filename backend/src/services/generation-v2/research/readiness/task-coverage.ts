// @ts-nocheck
import { jaccardSimilarity, normalizeText, tokenSet } from "../../knowledge/normalization/normalize-utils";
import type { CoverageDimension } from "../../shared/types/research-readiness.types";

function taskHit(task: string, corpus: string): boolean {
  const norm = normalizeText(task);
  if (norm.length < 4) return corpus.includes(norm);
  if (tokenSet(corpus).has(norm)) return true;
  const words = norm.split(/\s+/).filter((w) => w.length > 3);
  if (words.length && words.every((w) => corpus.includes(w))) return true;
  return jaccardSimilarity(task, corpus) >= 0.35;
}

export function computeTaskCoverage(tasks: string[], claims: Array<{ text: string }>): CoverageDimension {
  const corpus = claims.map((c) => c.text).join(" ").toLowerCase();
  const covered: string[] = [];
  const missing: string[] = [];

  for (const task of tasks) {
    if (taskHit(task, corpus)) covered.push(task);
    else missing.push(task);
  }

  const ratio = tasks.length ? covered.length / tasks.length : 1;
  return {
    label: "task",
    ratio,
    score: Math.round(ratio * 100),
    covered,
    missing,
  };
}
