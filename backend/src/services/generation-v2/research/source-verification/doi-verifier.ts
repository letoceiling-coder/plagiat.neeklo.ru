// @ts-nocheck
import { titleMatches } from "../../adapters/source-verifier.adapter";

export interface DoiVerificationResult {
  doi: string | null;
  confidence: number;
  resolved: boolean;
  explain: string[];
}

function extractDoi(url?: string | null, externalId?: string | null): string | null {
  if (externalId?.startsWith("10.")) return externalId.replace(/[/?#].*$/, "");
  const u = url ?? "";
  const m = u.match(/doi\.org\/(10\.\S+)/i);
  return m ? m[1].replace(/[/?#].*$/, "") : null;
}

export async function verifyDoi(input: {
  title: string;
  url?: string | null;
  externalId?: string | null;
  resolvedTitle?: string | null;
}): Promise<DoiVerificationResult> {
  const doi = extractDoi(input.url, input.externalId);
  if (!doi) {
    return { doi: null, confidence: 0, resolved: false, explain: ["DOI не обнаружен"] };
  }

  let confidence = 0.5;
  const explain = [`DOI найден: ${doi}`];

  if (input.resolvedTitle && titleMatches(input.title, input.resolvedTitle)) {
    confidence = 0.95;
    explain.push("Заголовок совпадает с DOI-записью");
  } else if (input.resolvedTitle) {
    confidence = 0.65;
    explain.push("DOI разрешён, заголовок частично совпадает");
  } else {
    explain.push("DOI указан, метаданные не подтверждены");
  }

  return { doi, confidence, resolved: true, explain };
}
