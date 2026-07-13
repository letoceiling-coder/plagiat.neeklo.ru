// @ts-nocheck
import type { WritingPreparationResult } from "../shared/types/writing.types";

export interface WriterService {
  /** TODO(Phase 3): consume WritingPackage — section writing chain. */
  prepareWritingPackages(projectId: string): Promise<WritingPreparationResult>;
}
