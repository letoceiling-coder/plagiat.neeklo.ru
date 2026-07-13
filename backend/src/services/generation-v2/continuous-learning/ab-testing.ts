// @ts-nocheck
import type { AbTestAssignment } from "../shared/types/continuous-learning.types";
import { getExperiment } from "./learning-store";
import { saveAbAssignment } from "./learning-store";

export function assignAbVariant(projectId: string, experimentId: string): AbTestAssignment {
  const exp = getExperiment(experimentId);
  if (!exp) throw new Error(`Experiment not found: ${experimentId}`);

  const variant: "A" | "B" = Math.random() < 0.5 ? "A" : "B";
  const assignment: AbTestAssignment = {
    experimentId,
    projectId,
    variant,
    assignedAt: new Date().toISOString(),
  };
  saveAbAssignment(assignment);
  return assignment;
}

export { recordExperimentOutcome } from "./prompt-experiments";
