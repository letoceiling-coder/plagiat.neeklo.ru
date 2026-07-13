// @ts-nocheck
export interface IsbnVerificationResult {
  isbn: string | null;
  valid: boolean | null;
  explain: string[];
}

function normalizeIsbn(raw: string): string {
  return raw.replace(/[-\s]/g, "").toUpperCase();
}

function checkIsbn10(s: string): boolean {
  if (!/^\d{9}[\dX]$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(s[i]) * (10 - i);
  const check = s[9] === "X" ? 10 : Number(s[9]);
  return (sum + check) % 11 === 0;
}

function checkIsbn13(s: string): boolean {
  if (!/^\d{13}$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(s[i]) * (i % 2 === 0 ? 1 : 3);
  const check = (10 - (sum % 10)) % 10;
  return check === Number(s[12]);
}

function extractIsbn(text: string): string | null {
  const m = text.match(/\b(?:ISBN[\s:-]*)?(?:97[89][-\s]?)?\d{1,5}[-\s]?\d{1,7}[-\s]?\d{1,6}[-\s]?[\dX]\b/i);
  return m ? m[0] : null;
}

export function verifyIsbn(input: {
  metadata?: Record<string, unknown> | null;
  url?: string | null;
  publisher?: string | null;
}): IsbnVerificationResult {
  const raw =
    (input.metadata?.isbn as string | undefined) ??
    extractIsbn(input.url ?? "") ??
    extractIsbn(input.publisher ?? "");

  if (!raw) return { isbn: null, valid: null, explain: ["ISBN не указан"] };

  const norm = normalizeIsbn(raw);
  const valid = norm.length === 10 ? checkIsbn10(norm) : norm.length === 13 ? checkIsbn13(norm) : false;
  return {
    isbn: norm,
    valid,
    explain: valid ? [`ISBN ${norm} прошёл проверку контрольной суммы`] : [`ISBN ${norm} некорректен`],
  };
}
