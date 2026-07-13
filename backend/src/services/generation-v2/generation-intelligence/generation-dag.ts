// @ts-nocheck
import type { GenerationDAG, GenerationDagEdge, GenerationDagNode, GenerationTask } from "../shared/types/generation-intelligence.types";
import { planParallelWaves, estimateParallelTotalMs } from "./parallel-planner";

export function buildGenerationDAG(tasks: GenerationTask[]): GenerationDAG {
  const nodes: GenerationDagNode[] = tasks.map((t) => ({
    id: t.dagNodeId,
    taskId: t.id,
    label: t.writingPackage.sectionMemory.title.slice(0, 80),
    parallelGroup: t.parallelGroup,
    dependencies: t.dependencies.map((depId) => {
      const dep = tasks.find((x) => x.id === depId);
      return dep?.dagNodeId ?? depId;
    }),
  }));

  const edges: GenerationDagEdge[] = [];
  for (const t of tasks) {
    for (const depId of t.dependencies) {
      const dep = tasks.find((x) => x.id === depId);
      if (dep) {
        edges.push({ from: dep.dagNodeId, to: t.dagNodeId, kind: "dependency" });
      }
    }
  }

  for (const t of tasks.filter((x) => x.mergePolicy.strategy === "chapter_bundle")) {
    const chapterSections = tasks.filter(
      (x) => x.writingPackage.chapterNum === t.writingPackage.chapterNum && x.writingPackage.kind === "section"
    );
    for (const sec of chapterSections) {
      edges.push({ from: sec.dagNodeId, to: t.dagNodeId, kind: "merge" });
    }
  }

  const waves = planParallelWaves(tasks);
  const criticalPathMs = estimateParallelTotalMs(waves);

  return {
    nodes,
    edges,
    parallelWaves: waves.length,
    criticalPathMs,
  };
}
