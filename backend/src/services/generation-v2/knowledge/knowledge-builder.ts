// @ts-nocheck
import { randomUUID } from "crypto";
import type {
  ExtractionContext,
  KnowledgeObject,
  SourceIngestInput,
} from "../shared/types/knowledge.types";
import type { SourceVerificationV2 } from "../shared/types/verification.types";
import { EXTRACTOR_VERSION } from "./knowledge-constants";
import { extractSummary } from "./extractors/summary-extractor";
import { extractClaims } from "./extractors/claim-extractor";
import { extractEntities } from "./extractors/entity-extractor";
import { extractConcepts } from "./extractors/concept-extractor";
import { extractRelations } from "./extractors/relation-extractor";
import { extractEvidence } from "./extractors/evidence-extractor";

export function buildKnowledgeObject(source: SourceIngestInput, ctx: ExtractionContext): KnowledgeObject {
  const verification = (source.verificationV2 as SourceVerificationV2 | null) ?? null;
  const scores = (source.scoresJson ?? {}) as Record<string, number>;
  const excerpt =
    source.parsedExcerpt?.trim() ||
    `Научный источник «${source.title}» по теме «${ctx.topic}». ${source.publisher ?? ""}`.trim();

  const summary = extractSummary(excerpt, source.title);
  const claims = extractClaims(excerpt, source.title);
  const entities = extractEntities(source, excerpt);
  const concepts = extractConcepts(ctx, excerpt, source.title);
  const relations = extractRelations(source.id, claims, entities, concepts);
  const evidence = extractEvidence(claims, excerpt);

  const objectId = randomUUID();

  return {
    id: objectId,
    projectId: source.projectId,
    source: {
      id: source.id,
      title: source.title,
      authors: source.authors,
      year: source.year,
      publisher: source.publisher,
      url: source.url,
      sourceType: source.sourceType,
      provider: source.provider,
      excerpt,
      verification,
      sourceScore: scores.sourceScore ?? verification?.sourceScore ?? scores.discoveryScore ?? 0,
    },
    summary,
    claims,
    entities,
    concepts,
    relations,
    evidence,
    metadata: {
      extractedAt: new Date().toISOString(),
      extractorVersion: EXTRACTOR_VERSION,
      topic: ctx.topic,
      domain: ctx.domain,
      language: verification?.language ?? null,
      claimCount: claims.length,
      entityCount: entities.length,
      conceptCount: concepts.length,
      relationCount: relations.length,
      evidenceCount: evidence.length,
      phase: "1C.1",
    },
  };
}
