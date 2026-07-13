// @ts-nocheck
import { KNOWN_PUBLISHERS, PREDATORY_PUBLISHERS } from "./verification-constants";

export interface PublisherVerificationResult {
  score: number;
  explain: string[];
}

export function verifyPublisher(input: {
  publisher?: string | null;
  url?: string | null;
  openAlexPublisher?: string | null;
}): PublisherVerificationResult {
  const name = (input.openAlexPublisher ?? input.publisher ?? "").trim();
  const explain: string[] = [];
  if (!name) {
    try {
      if (input.url) {
        const host = new URL(input.url).hostname.replace(/^www\./, "");
        if (host.includes("cyberleninka")) {
          explain.push("Издатель определён по домену: CyberLeninka");
          return { score: KNOWN_PUBLISHERS.cyberleninka, explain };
        }
      }
    } catch {
      /* invalid url */
    }
    explain.push("Издатель не указан — нейтральная оценка");
    return { score: 45, explain };
  }

  const lower = name.toLowerCase();
  for (const p of PREDATORY_PUBLISHERS) {
    if (p.test(lower)) {
      explain.push(`Подозрительный издатель: ${name}`);
      return { score: 20, explain };
    }
  }

  for (const [key, score] of Object.entries(KNOWN_PUBLISHERS)) {
    if (lower.includes(key)) {
      explain.push(`Известный издатель «${name}» (${score})`);
      return { score, explain };
    }
  }

  explain.push(`Издатель «${name}» — базовая оценка`);
  return { score: 55, explain };
}
