// @ts-nocheck
export interface RetractionResult {
  retracted: boolean;
  retractionSource: string | null;
  explain: string[];
}

export function detectRetraction(input: {
  openAlexRetracted?: boolean;
  openAlexSource?: string | null;
  metadata?: Record<string, unknown> | null;
}): RetractionResult {
  if (input.openAlexRetracted) {
    return {
      retracted: true,
      retractionSource: input.openAlexSource ?? "openalex",
      explain: ["Источник отозван (OpenAlex is_retracted)"],
    };
  }
  if (input.metadata?.retracted === true) {
    return {
      retracted: true,
      retractionSource: (input.metadata.retractionSource as string) ?? "metadata",
      explain: ["Источник отмечен как retracted в metadata"],
    };
  }
  return { retracted: false, retractionSource: null, explain: ["Retraction не обнаружена"] };
}
