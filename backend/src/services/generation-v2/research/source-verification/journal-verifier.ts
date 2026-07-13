// @ts-nocheck
import type { JournalQuality } from "../../shared/types/verification.types";
import { JOURNAL_TIER_PATTERNS } from "./verification-constants";

export interface JournalVerificationResult {
  quality: JournalQuality;
  journalScore: number;
  explain: string[];
}

export function verifyJournal(input: {
  publisher?: string | null;
  journalName?: string | null;
  sourceType?: string;
}): JournalVerificationResult {
  const label = (input.journalName ?? input.publisher ?? "").trim();
  const explain: string[] = [];

  if (input.sourceType === "law") {
    explain.push("Нормативный источник — tier law");
    return { quality: { tier: "rsci", score: 80 }, journalScore: 80, explain };
  }

  if (!label) {
    explain.push("Журнал не определён");
    return { quality: { tier: "unknown", score: 40 }, journalScore: 40, explain };
  }

  for (const { pattern, tier, score } of JOURNAL_TIER_PATTERNS) {
    if (pattern.test(label)) {
      explain.push(`Журнал «${label}» — tier ${tier}`);
      return { quality: { tier, score }, journalScore: score, explain };
    }
  }

  explain.push(`Журнал «${label}» — tier unknown`);
  return { quality: { tier: "unknown", score: 50 }, journalScore: 50, explain };
}
