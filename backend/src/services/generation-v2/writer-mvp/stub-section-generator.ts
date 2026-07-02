import type { WritingPackage } from "../shared/types/writing.types";
import type { WriterInput } from "../shared/types/writer-platform.types";
import {
  generateOptimizedSectionText,
  pickOptimizedCitationsUsed,
  pickOptimizedClaimsCovered,
  countWords,
  estimateQualityStub,
} from "./optimized-section-generator";

/** Section generator facade — Phase 3C delegates to optimized generator. */
export function generateStubSectionText(pkg: WritingPackage, writerInput?: WriterInput): string {
  return generateOptimizedSectionText(pkg, writerInput);
}

export function pickCitationsUsed(pkg: WritingPackage): string[] {
  return pickOptimizedCitationsUsed(pkg);
}

export function pickClaimsCovered(pkg: WritingPackage): string[] {
  return pickOptimizedClaimsCovered(pkg);
}

export { countWords, estimateQualityStub };
