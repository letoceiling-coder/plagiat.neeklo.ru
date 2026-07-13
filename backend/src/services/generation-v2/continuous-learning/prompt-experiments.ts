// @ts-nocheck
import type { PromptExperiment } from "../shared/types/continuous-learning.types";
import { getExperiment, listExperiments, saveExperiment } from "./learning-store";

let seq = 0;

export function createPromptExperiment(input: {
  name: string;
  promptA: string;
  promptB: string;
}): PromptExperiment {
  seq += 1;
  const exp: PromptExperiment = {
    id: `exp-${Date.now()}-${seq}`,
    name: input.name,
    promptA: input.promptA,
    promptB: input.promptB,
    status: "active",
    createdAt: new Date().toISOString(),
    outcomesA: 0,
    outcomesB: 0,
    winsA: 0,
    winsB: 0,
  };
  saveExperiment(exp);
  return exp;
}

export function listPromptExperiments(): PromptExperiment[] {
  return listExperiments();
}

export function recordExperimentOutcome(experimentId: string, variant: "A" | "B", compositeScore: number): void {
  const exp = getExperiment(experimentId);
  if (!exp || exp.status !== "active") return;

  const otherAvg =
    variant === "A"
      ? exp.winsB / Math.max(1, exp.outcomesB)
      : exp.winsA / Math.max(1, exp.outcomesA);

  if (variant === "A") {
    exp.outcomesA += 1;
    if (compositeScore >= otherAvg || exp.outcomesB === 0) exp.winsA += 1;
  } else {
    exp.outcomesB += 1;
    if (compositeScore >= otherAvg || exp.outcomesA === 0) exp.winsB += 1;
  }

  if (exp.outcomesA + exp.outcomesB >= 20) exp.status = "completed";
  saveExperiment(exp);
}

export function getAutomaticPromptRanking(): Array<{ prompt: string; score: number; samples: number }> {
  return listExperiments()
    .flatMap((e) => [
      { prompt: e.promptA, score: e.outcomesA ? e.winsA / e.outcomesA : 0, samples: e.outcomesA },
      { prompt: e.promptB, score: e.outcomesB ? e.winsB / e.outcomesB : 0, samples: e.outcomesB },
    ])
    .reduce<Array<{ prompt: string; score: number; samples: number }>>((acc, row) => {
      const existing = acc.find((a) => a.prompt === row.prompt);
      if (existing) {
        existing.score = (existing.score * existing.samples + row.score * row.samples) / (existing.samples + row.samples);
        existing.samples += row.samples;
      } else {
        acc.push({ ...row });
      }
      return acc;
    }, [])
    .sort((a, b) => b.score - a.score);
}
