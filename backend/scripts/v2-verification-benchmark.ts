/**
 * Phase 1B.2 verification benchmark — run with GEN_MOCK_MODE=1 for offline.
 * Usage: cd backend && npx tsx scripts/v2-verification-benchmark.ts
 */
import { buildMockSearchCandidates } from "../src/services/generation-v2/research/source-discovery/discovery-mock";
import { verifySingleSource } from "../src/services/generation-v2/research/source-verification/verify-source";

async function main() {
  process.env.GEN_MOCK_MODE = process.env.GEN_MOCK_MODE ?? "1";
  console.log("GEN_MOCK_MODE=", process.env.GEN_MOCK_MODE);

  const topics = [
    { topic: "Цифровая трансформация бухгалтерского учёта ООО Ромашка", domain: "economics" },
    { topic: "LegalTech и применение ИИ в юридической практике", domain: "legaltech" },
    { topic: "Маркетинг e-commerce в fashion-индустрии", domain: "marketing" },
  ];

  let totalMs = 0;
  let totalSources = 0;
  let totalVerified = 0;

  for (const { topic, domain } of topics) {
    const candidates = buildMockSearchCandidates([topic], "benchmark-pass", 30);
    const started = Date.now();
    let verified = 0;

    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      const result = await verifySingleSource(
        {
          id: `mock-${i}`,
          projectId: "mock-project",
          title: c.title,
          authors: c.authors,
          year: c.year ?? null,
          publisher: c.publisher ?? null,
          url: c.url ?? null,
          externalId: c.externalId ?? null,
          provider: c.provider,
          sourceType: c.sourceType,
          parsedExcerpt: (c.metadata?.excerpt as string) ?? null,
          scoresJson: {},
          metadata: c.metadata ?? {},
        },
        { topic, domain }
      );
      if (result.verification.status === "verified") verified++;
    }

    const ms = Date.now() - started;
    totalMs += ms;
    totalSources += candidates.length;
    totalVerified += verified;

    console.log(
      `[${domain}] sources=${candidates.length} verified=${verified} (${Math.round((verified / candidates.length) * 100)}%) time=${ms}ms avg=${Math.round(ms / candidates.length)}ms/source`
    );
  }

  console.log("\n--- Aggregate ---");
  console.log(`Total sources: ${totalSources}`);
  console.log(`Avg verification time: ${Math.round(totalMs / totalSources)}ms/source`);
  console.log(`Success rate: ${Math.round((totalVerified / totalSources) * 100)}%`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
