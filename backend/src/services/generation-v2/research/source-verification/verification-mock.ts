// @ts-nocheck
import type { DiscoveryCandidateInput, SourceVerificationV2 } from "../../shared/types/verification.types";
import type { VerifySourceContext } from "./verify-source";
import { verifyIsbn } from "./isbn-verifier";
import { verifyIssn } from "./issn-verifier";
import { verifyPublisher } from "./publisher-verifier";
import { verifyJournal } from "./journal-verifier";
import { verifyAuthors } from "./author-verifier";
import { detectLanguage } from "./language-detector";
import { detectCountry } from "./country-detector";
import { normalizeCitationScore } from "./citation-counter";
import { detectRetraction } from "./retraction-detector";
import { computeScoreBreakdown, finalizeVerification } from "./verification-scorer";

/** Offline verification for GEN_MOCK_MODE — no network. */
export function buildMockVerification(
  source: DiscoveryCandidateInput,
  ctx: VerifySourceContext
): { verification: SourceVerificationV2; parsedExcerpt: string | null } {
  const metadata = (source.metadata ?? {}) as Record<string, unknown>;
  const excerpt =
    source.parsedExcerpt ??
    (metadata.excerpt as string | undefined) ??
    `Научная статья по теме «${ctx.topic}». ${source.title}`;

  const doiResult = {
    doi: source.externalId?.startsWith("10.") ? source.externalId : null,
    confidence: source.url?.includes("doi") ? 0.85 : 0.45,
    explain: ["Mock DOI verification"],
  };

  const isbnResult = verifyIsbn({ metadata, url: source.url, publisher: source.publisher });
  const issnResult = verifyIssn({ metadata, publisher: source.publisher });
  const publisherResult = verifyPublisher({ publisher: source.publisher, url: source.url });
  const journalResult = verifyJournal({ publisher: source.publisher, sourceType: source.sourceType });
  const authorResult = verifyAuthors({ authors: source.authors });
  const langResult = detectLanguage(`${source.title}\n${excerpt}`);
  const countryResult = detectCountry({ url: source.url, publisher: source.publisher });
  const mockCitations = 12 + (source.title.length % 30);
  const citationNorm = normalizeCitationScore(mockCitations);
  const retraction = detectRetraction({ metadata });

  const explainability = [
    "Mock mode — offline verification",
    ...doiResult.explain,
    ...isbnResult.explain,
    ...issnResult.explain,
    ...publisherResult.explain,
    ...journalResult.explain,
    ...authorResult.explain,
    ...langResult.explain,
    ...countryResult.explain,
    ...citationNorm.explain,
    ...retraction.explain,
  ];

  const breakdown = computeScoreBreakdown({
    doiConfidence: doiResult.confidence,
    excerpt,
    topic: ctx.topic,
    domain: ctx.domain,
    title: source.title,
    journalScore: journalResult.journalScore,
    publisherScore: publisherResult.score,
    authorScore: authorResult.score,
    citationScore: citationNorm.score,
    year: source.year,
  });

  const partial = {
    verifyMethod: "mock_verification",
    doi: doiResult.doi,
    isbn: isbnResult.isbn,
    issn: issnResult.issn,
    doiConfidence: doiResult.confidence,
    isbnValid: isbnResult.valid,
    issnValid: issnResult.valid,
    retracted: false,
    retractionSource: null,
    language: langResult.language,
    country: countryResult.country,
    citationCount: mockCitations,
    journalQuality: journalResult.quality,
    publisherScore: publisherResult.score,
    authorScore: authorResult.score,
    journalScore: journalResult.journalScore,
    warnings: [] as string[],
    explainability,
  };

  const finalized = finalizeVerification({
    breakdown,
    topic: ctx.topic,
    domain: ctx.domain,
    title: source.title,
    excerpt,
    retracted: false,
    blocked: false,
    partial,
  });

  return {
    parsedExcerpt: excerpt,
    verification: {
      status: finalized.status,
      verifyMethod: "mock_verification",
      doi: doiResult.doi,
      isbn: isbnResult.isbn,
      issn: issnResult.issn,
      doiConfidence: doiResult.confidence,
      isbnValid: isbnResult.valid,
      issnValid: issnResult.valid,
      retracted: false,
      retractionSource: null,
      language: langResult.language,
      country: countryResult.country,
      citationCount: mockCitations,
      journalQuality: journalResult.quality,
      publisherScore: publisherResult.score,
      authorScore: authorResult.score,
      journalScore: journalResult.journalScore,
      verificationScore: finalized.verificationScore,
      sourceScore: finalized.sourceScore,
      scoreBreakdown: finalized.scoreBreakdown,
      warnings: finalized.warnings,
      explainability,
    },
  };
}
