// @ts-nocheck
import { env } from "../../../../config/env";
import { verifyRealSource } from "../../adapters/source-verifier.adapter";
import { isBlockedSource } from "../../adapters/verification.adapter";
import type { DiscoveryCandidateInput, SourceVerificationV2 } from "../../shared/types/verification.types";
import { isMockMode } from "../research-mock";
import { verifyDoi } from "./doi-verifier";
import { verifyIsbn } from "./isbn-verifier";
import { verifyIssn } from "./issn-verifier";
import { verifyPublisher } from "./publisher-verifier";
import { verifyJournal } from "./journal-verifier";
import { verifyAuthors } from "./author-verifier";
import { detectLanguage } from "./language-detector";
import { detectCountry } from "./country-detector";
import { normalizeCitationScore } from "./citation-counter";
import { detectRetraction } from "./retraction-detector";
import { fetchOpenAlexMetadata } from "./openalex-metadata";
import { computeScoreBreakdown, finalizeVerification } from "./verification-scorer";
import { buildMockVerification } from "./verification-mock";

export interface VerifySourceContext {
  topic: string;
  domain: string;
}

export interface VerifySourceResult {
  verification: SourceVerificationV2;
  parsedExcerpt: string | null;
  durationMs: number;
}

export async function verifySingleSource(
  source: DiscoveryCandidateInput,
  ctx: VerifySourceContext
): Promise<VerifySourceResult> {
  const started = Date.now();

  if (isMockMode()) {
    const mock = buildMockVerification(source, ctx);
    return { ...mock, durationMs: Date.now() - started };
  }

  const metadata = (source.metadata ?? {}) as Record<string, unknown>;
  let excerpt = source.parsedExcerpt ?? (metadata.excerpt as string | undefined) ?? "";
  let verifyMethod = "pending";
  let resolvedTitle: string | null = null;
  let resolvedAuthors: string[] | undefined;

  const blocked = isBlockedSource(source.url, source.title, ctx.topic);

  let parsed = null;
  if (!blocked && source.sourceType !== "law") {
    parsed = await verifyRealSource({
      title: source.title,
      url: source.url,
      externalId: source.externalId,
    });
    if (parsed?.text) {
      excerpt = parsed.text;
      resolvedTitle = parsed.title ?? null;
      resolvedAuthors = parsed.authors;
      verifyMethod = parsed.verifyMethod;
    }
  } else if (source.sourceType === "law") {
    verifyMethod = "trusted-law";
    excerpt = excerpt || source.title;
  }

  const openAlex = await fetchOpenAlexMetadata({
    url: source.url,
    externalId: source.externalId,
  });

  const doiResult = await verifyDoi({
    title: source.title,
    url: source.url,
    externalId: source.externalId,
    resolvedTitle,
  });

  const isbnResult = verifyIsbn({ metadata, url: source.url, publisher: source.publisher });
  const issnResult = verifyIssn({
    metadata,
    publisher: source.publisher,
    openAlexIssn: openAlex?.issn ?? null,
  });

  const publisherResult = verifyPublisher({
    publisher: source.publisher,
    url: source.url,
    openAlexPublisher: openAlex?.publisher ?? null,
  });

  const journalResult = verifyJournal({
    publisher: source.publisher,
    journalName: openAlex?.journalName ?? null,
    sourceType: source.sourceType,
  });

  const authorResult = verifyAuthors({ authors: source.authors, resolvedAuthors });

  const langResult = detectLanguage(`${source.title}\n${excerpt}`, openAlex?.language);
  const countryResult = detectCountry({
    url: source.url,
    publisher: source.publisher,
    openAlexCountry: openAlex?.countryCode ?? null,
  });

  const citationNorm = normalizeCitationScore(openAlex?.citedByCount ?? null);
  const retraction = detectRetraction({
    openAlexRetracted: openAlex?.isRetracted,
    openAlexSource: openAlex?.retractionSource,
    metadata,
  });

  const explainability: string[] = [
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

  if (parsed) explainability.push(`V1 verifyRealSource: ${verifyMethod}`);
  if (blocked) explainability.push("URL заблокирован blocklist");

  const warnings: string[] = [];
  if (source.year != null && (source.year < env.genSourceYearMin || source.year > env.genSourceYearMax)) {
    warnings.push(`Год ${source.year} вне диапазона ${env.genSourceYearMin}–${env.genSourceYearMax}`);
  }
  if (!excerpt || excerpt.length < 120) warnings.push("Короткий excerpt (<120 символов)");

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
    verifyMethod,
    doi: doiResult.doi,
    isbn: isbnResult.isbn,
    issn: issnResult.issn,
    doiConfidence: doiResult.confidence,
    isbnValid: isbnResult.valid,
    issnValid: issnResult.valid,
    retracted: retraction.retracted,
    retractionSource: retraction.retractionSource,
    language: langResult.language,
    country: countryResult.country,
    citationCount: openAlex?.citedByCount ?? null,
    journalQuality: journalResult.quality,
    publisherScore: publisherResult.score,
    authorScore: authorResult.score,
    journalScore: journalResult.journalScore,
    warnings,
    explainability,
  };

  const finalized = finalizeVerification({
    breakdown,
    topic: ctx.topic,
    domain: ctx.domain,
    title: source.title,
    excerpt,
    retracted: retraction.retracted,
    blocked,
    partial,
  });

  const verification: SourceVerificationV2 = {
    status: finalized.status,
    verifyMethod,
    doi: doiResult.doi,
    isbn: isbnResult.isbn,
    issn: issnResult.issn,
    doiConfidence: doiResult.confidence,
    isbnValid: isbnResult.valid,
    issnValid: issnResult.valid,
    retracted: retraction.retracted,
    retractionSource: retraction.retractionSource,
    language: langResult.language,
    country: countryResult.country,
    citationCount: openAlex?.citedByCount ?? null,
    journalQuality: journalResult.quality,
    publisherScore: publisherResult.score,
    authorScore: authorResult.score,
    journalScore: journalResult.journalScore,
    verificationScore: finalized.verificationScore,
    sourceScore: finalized.sourceScore,
    scoreBreakdown: finalized.scoreBreakdown,
    warnings: finalized.warnings,
    explainability,
  };

  return {
    verification,
    parsedExcerpt: excerpt || null,
    durationMs: Date.now() - started,
  };
}
