// @ts-nocheck
export interface IssnVerificationResult {
  issn: string | null;
  valid: boolean | null;
  explain: string[];
}

function checkIssn(raw: string): boolean {
  const s = raw.replace(/[-\s]/g, "").toUpperCase();
  if (!/^\d{7}[\dX]$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 7; i++) sum += Number(s[i]) * (8 - i);
  const check = s[7] === "X" ? 10 : Number(s[7]);
  return (sum + check) % 11 === 0;
}

function extractIssn(text: string): string | null {
  const m = text.match(/\b(?:ISSN[\s:-]*)?\d{4}[-\s]?\d{3}[\dX]\b/i);
  return m ? m[0] : null;
}

export function verifyIssn(input: {
  metadata?: Record<string, unknown> | null;
  publisher?: string | null;
  openAlexIssn?: string | null;
}): IssnVerificationResult {
  const raw =
    input.openAlexIssn ??
    (input.metadata?.issn as string | undefined) ??
    extractIssn(input.publisher ?? "");

  if (!raw) return { issn: null, valid: null, explain: ["ISSN не указан"] };

  const norm = raw.replace(/[-\s]/g, "").toUpperCase();
  const formatted = `${norm.slice(0, 4)}-${norm.slice(4)}`;
  const valid = checkIssn(formatted);
  return {
    issn: formatted,
    valid,
    explain: valid ? [`ISSN ${formatted} валиден`] : [`ISSN ${formatted} некорректен`],
  };
}
