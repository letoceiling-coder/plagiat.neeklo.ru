// @ts-nocheck
import type { PlanningResult } from "../shared/types/planning.types";

export interface PlannerService {
  buildOutline(projectId: string): Promise<PlanningResult["outline"]>;
  buildChapterPlans(projectId: string): Promise<PlanningResult["chapterPlans"]>;
  runPlanning(projectId: string): Promise<PlanningResult>;
}
