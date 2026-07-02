/**
 * Phase 1C.1 knowledge extraction benchmark — GEN_MOCK_MODE=1 default.
 */
import { buildMockSearchCandidates } from "../src/services/generation-v2/research/source-discovery/discovery-mock";
import { buildKnowledgeObject } from "../src/services/generation-v2/knowledge/knowledge-builder";

async function main() {
  process.env.GEN_MOCK_MODE = process.env.GEN_MOCK_MODE ?? "1";

  const topics = [
    { topic: "Цифровая трансформация бухгалтерского учёта", domain: "economics", keyConcepts: ["учёт", "цифровизация", "эффективность"] },
    { topic: "LegalTech и ИИ в юридической практике", domain: "legaltech", keyConcepts: ["право", "ИИ", "автоматизация"] },
    { topic: "Маркетинг e-commerce", domain: "marketing", keyConcepts: ["маркетинг", "продажи", "аналитика"] },
  ];

  let totalClaims = 0;
  let totalEntities = 0;
  let totalRelations = 0;
  let totalObjects = 0;

  for (const t of topics) {
    const candidates = buildMockSearchCandidates([t.topic], "bench", 10);
    let claims = 0;
    let entities = 0;
    let relations = 0;

    for (const c of candidates) {
      const obj = buildKnowledgeObject(
        {
          id: `mock-${c.externalId}`,
          projectId: "bench",
          title: c.title,
          authors: c.authors,
          year: c.year ?? null,
          publisher: c.publisher ?? null,
          url: c.url ?? null,
          provider: c.provider,
          sourceType: c.sourceType,
          parsedExcerpt: (c.metadata?.excerpt as string) ?? null,
          verification: "verified",
          verificationV2: { status: "verified", sourceScore: 65, language: "ru" },
          scoresJson: { sourceScore: 65 },
          userExcluded: false,
        },
        { topic: t.topic, domain: t.domain, keyConcepts: t.keyConcepts }
      );
      claims += obj.claims.length;
      entities += obj.entities.length;
      relations += obj.relations.length;
      totalObjects++;
    }

    totalClaims += claims;
    totalEntities += entities;
    totalRelations += relations;

    console.log(
      `[${t.domain}] objects=${candidates.length} claims=${claims} entities=${entities} relations=${relations}`
    );
  }

  console.log("\n--- Aggregate ---");
  console.log(`Knowledge objects: ${totalObjects}`);
  console.log(`Total claims: ${totalClaims}`);
  console.log(`Total entities: ${totalEntities}`);
  console.log(`Total relations: ${totalRelations}`);
  console.log(`Avg claims/source: ${(totalClaims / totalObjects).toFixed(1)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
