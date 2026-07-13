// @ts-nocheck
import { randomUUID } from "crypto";
import type { GenerationLoadContext, GenerationTask } from "../shared/types/generation-intelligence.types";
import type { WritingPackage } from "../shared/types/writing.types";
import { PROMPT_VERSION } from "./generation-constants";
import { selectModel } from "./model-selector";
import { buildRetryPolicy, estimateRetryOverheadMs } from "./retry-strategy";
import { estimateTaskCostUsd } from "./cost-planner";
import { planTaskTokens } from "./token-planner";
import { buildMergePolicy } from "./merge-planner";
import { buildHumanizerStrategy } from "./humanizer-strategy";
import { buildAntiAiStrategy } from "./anti-ai-strategy";
import { BASE_TIME_MS } from "./generation-constants";
import { assignParallelGroups } from "./parallel-planner";

function taskSortKey(pkg: WritingPackage): number {
  return pkg.priority;
}

function buildDependencies(sorted: GenerationTask[]): GenerationTask[] {
  return sorted.map((task, idx) => {
    if (idx === 0) return { ...task, dependencies: [] };
    const prev = sorted[idx - 1]!;
    const deps: string[] = [prev.id];

    if (task.writingPackage.kind === "section" && task.writingPackage.sectionNum === 1) {
      const prevChapter = task.writingPackage.chapterNum! - 1;
      if (prevChapter >= 1) {
        const lastSec = sorted
          .filter(
            (t) =>
              t.writingPackage.chapterNum === prevChapter &&
              t.writingPackage.kind === "section" &&
              t.writingPackage.sectionNum === 3
          )
          .pop();
        if (lastSec && lastSec.id !== prev.id) {
          deps.length = 0;
          deps.push(lastSec.id);
        }
      }
    }

    return { ...task, dependencies: [...new Set(deps)] };
  });
}

function buildSingleTask(projectId: string, pkg: WritingPackage, index: number): GenerationTask {
  const model = selectModel(pkg);
  const retryPolicy = buildRetryPolicy();
  const tokens = planTaskTokens(pkg);
  const baseMs = BASE_TIME_MS[model.profile] ?? 40000;
  const expectedLength = pkg.sectionPlan?.targetWords ?? Math.round(tokens.output / 1.35);

  return {
    id: randomUUID(),
    projectId,
    writingPackage: pkg,
    targetModel: model.modelId,
    promptVersion: PROMPT_VERSION,
    tokenBudget: pkg.tokenBudget,
    expectedLength,
    retryPolicy,
    mergePolicy: buildMergePolicy(pkg),
    priority: pkg.priority + index,
    dependencies: [],
    estimatedCostUsd: estimateTaskCostUsd(model.profile, tokens.input, tokens.output),
    estimatedTimeMs: baseMs + estimateRetryOverheadMs(retryPolicy) * 0.2,
    parallelGroup: 0,
    dagNodeId: `gen-node-${pkg.chapterNum ?? "x"}-${pkg.sectionNum ?? pkg.kind}-${index}`,
    humanizerStrategy: buildHumanizerStrategy(pkg),
    antiAiStrategy: buildAntiAiStrategy(pkg),
    phase: "2C",
  };
}

export function buildGenerationTasks(ctx: GenerationLoadContext): GenerationTask[] {
  const sortedPkgs = [...ctx.writingPackages].sort((a, b) => taskSortKey(a) - taskSortKey(b));
  let tasks = sortedPkgs.map((pkg, i) => buildSingleTask(ctx.projectId, pkg, i));
  tasks = buildDependencies(tasks);
  tasks = assignParallelGroups(tasks);
  return tasks;
}
