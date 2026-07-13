// @ts-nocheck
import type { WritingPackage } from "../shared/types/writing.types";
import type { WriterInput } from "../shared/types/writer-platform.types";

/** Compresses writing package into prompt-ready brief without changing contracts. */
export function compressWritingContext(writingPackage: WritingPackage): {
  topic: string;
  title: string;
  goal: string;
  scope: string;
  conclusion: string;
  structureDirectives: string[];
  terminology: string[];
  claims: Array<{ id: string; text: string }>;
  citations: Array<{ label: string; title: string }>;
} {
  return {
    topic: writingPackage.projectMemory.topic,
    title: writingPackage.sectionMemory.title,
    goal: writingPackage.sectionPlan?.goal ?? writingPackage.sectionMemory.goal,
    scope: writingPackage.sectionPlan?.scope ?? writingPackage.sectionMemory.scope,
    conclusion:
      writingPackage.sectionPlan?.expectedConclusion ?? writingPackage.sectionMemory.expectedConclusion,
    structureDirectives: writingPackage.promptPack?.sectionDirectives ?? [],
    terminology: writingPackage.sectionMemory.terminology,
    claims: writingPackage.claims.map((c) => ({ id: c.id, text: c.text })),
    citations: writingPackage.citations.map((c) => ({ label: c.label, title: c.title })),
  };
}

export function packWriterPromptContext(
  writerInput: WriterInput,
  writingPackage: WritingPackage
): string {
  const ctx = compressWritingContext(writingPackage);
  const lines = [
    `sectionId=${writerInput.sectionId}`,
    `title=${ctx.title}`,
    `topic=${ctx.topic}`,
    `goal=${ctx.goal}`,
    `scope=${ctx.scope}`,
    `targetWords=${writingPackage.sectionPlan?.targetWords ?? writerInput.expectedLengthWords}`,
    `structure=${ctx.structureDirectives.join("|")}`,
    `terms=${ctx.terminology.join(", ")}`,
    `claims=${ctx.claims.map((c) => c.id).join(",")}`,
    `citations=${ctx.citations.map((c) => c.label).join(",")}`,
  ];
  return lines.join("\n");
}
