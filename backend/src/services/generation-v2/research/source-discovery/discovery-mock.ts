// @ts-nocheck
import type { SourceCandidate } from "../../../generation/types";

/** Mock candidates for GEN_MOCK_MODE / offline benchmark. */
export function buildMockSearchCandidates(
  queries: string[],
  passId: string,
  limit: number
): SourceCandidate[] {
  const out: SourceCandidate[] = [];
  const baseYear = 2024;
  queries.slice(0, Math.min(queries.length, 5)).forEach((q, qi) => {
    for (let i = 0; i < Math.min(3, Math.ceil(limit / 10)); i++) {
      out.push({
        provider: passId.includes("concept") ? "openalex-ru" : "cyberleninka",
        sourceType: "article",
        title: `Исследование: ${q.slice(0, 60)} — аспект ${i + 1}`,
        authors: ["Иванов И.И.", "Петров П.П."],
        year: baseYear - (qi % 3),
        publisher: "CyberLeninka",
        url: `https://cyberleninka.ru/article/n/mock-${passId}-${qi}-${i}`,
        externalId: `mock://${passId}/${qi}/${i}`,
        metadata: {
          excerpt: `Научная статья по теме «${q}». Рассматриваются теоретические и практические аспекты проблемы в контексте российской экономики и управления.`,
          passId,
        },
      });
    }
  });
  return out;
}

export { isMockMode } from "../../research/research-mock";
