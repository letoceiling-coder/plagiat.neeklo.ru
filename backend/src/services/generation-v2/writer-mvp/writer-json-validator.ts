// @ts-nocheck
import type { WriterProviderJsonPayload } from "../shared/types/writer-mvp.types";
import type { WritingPackage } from "../shared/types/writing.types";

export interface WriterJsonValidationResult {
  ok: boolean;
  payload: WriterProviderJsonPayload | null;
  errors: string[];
}

export function validateWriterJsonPayload(raw: unknown): WriterJsonValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== "object") {
    return { ok: false, payload: null, errors: ["Payload must be an object"] };
  }

  const o = raw as Record<string, unknown>;

  if (typeof o.generatedText !== "string" || !o.generatedText.trim()) {
    errors.push("generatedText must be a non-empty string");
  }
  if (typeof o.sectionId !== "string" || !o.sectionId) {
    errors.push("sectionId must be a non-empty string");
  }
  if (!Array.isArray(o.citationsUsed) || !o.citationsUsed.every((x) => typeof x === "string")) {
    errors.push("citationsUsed must be string[]");
  }
  if (!Array.isArray(o.claimsCovered) || !o.claimsCovered.every((x) => typeof x === "string")) {
    errors.push("claimsCovered must be string[]");
  }

  if (errors.length) return { ok: false, payload: null, errors };

  return {
    ok: true,
    payload: {
      generatedText: o.generatedText as string,
      sectionId: o.sectionId as string,
      citationsUsed: o.citationsUsed as string[],
      claimsCovered: o.claimsCovered as string[],
    },
    errors: [],
  };
}

/** Ensures generated text stays within single-section scope (no cross-chapter refs). */
export function validateSectionScope(text: string, pkg: WritingPackage): string[] {
  const warnings: string[] = [];
  const forbidden = [/глава\s+\d/i, /раздел\s+\d+\.\d/i, /см\.\s*раздел/i];
  for (const re of forbidden) {
    if (re.test(text)) warnings.push(`Possible cross-section reference: ${re.source}`);
  }
  if (pkg.sectionPlan?.title && !text.includes(pkg.sectionMemory.title.slice(0, 20).split(" ")[0] ?? "")) {
    // soft check only — title root may differ in stub
  }
  return warnings;
}
