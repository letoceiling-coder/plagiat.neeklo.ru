// @ts-nocheck
export const EXTRACTOR_VERSION = "1.0.0";
export const INGEST_BATCH_SIZE = 5;
export const MAX_CLAIMS_PER_SOURCE = 8;
export const MAX_ENTITIES_PER_SOURCE = 12;
export const MAX_CONCEPTS_PER_SOURCE = 6;

export const LAW_PATTERNS = [
  /\b(?:ФЗ|федеральный\s+закон)\s*(?:№|N)?\s*[\d-]+/gi,
  /\bГОСТ\s+[\d.-]+/gi,
  /\b(?:ст\.|статья)\s*\d+/gi,
];

export const ORG_SUFFIXES = /(?:ООО|АО|ПАО|ЗАО|ИП|ФГБОУ|ВУЗ)\s+[«"]?[А-ЯA-Z][^,.;«»"]{2,40}/gi;
