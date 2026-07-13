// @ts-nocheck
import type { WritingPackage } from "../shared/types/writing.types";
import type { WriterInput } from "../shared/types/writer-platform.types";
import { compressWritingContext } from "./context-compression";
import { getRequiredTerminology } from "./terminology-rules";
import { resolveSectionCitations } from "./citation-resolver";
import { getStructureMarkers } from "./academic-style-rules";

export interface PackedWriterPrompt {
  systemRules: string[];
  userBrief: string;
  jsonSchema: string;
  structureMarkers: string[];
  minWords: number;
}

export function packWriterPrompt(
  writerInput: WriterInput,
  writingPackage: WritingPackage,
  minWords: number
): PackedWriterPrompt {
  const ctx = compressWritingContext(writingPackage);
  const terms = getRequiredTerminology(writingPackage);
  const { labels } = resolveSectionCitations(writingPackage);
  const markers = getStructureMarkers();

  const systemRules = [
    "Академический стиль ВКР на русском языке.",
    "Только один раздел — без ссылок на другие главы.",
    `Обязательные структурные маркеры: ${markers.join(", ")}.`,
    `Минимальный объём: ${minWords} слов.`,
    `Все термины: ${terms.join(", ")}.`,
    `Все claims: ${ctx.claims.map((c) => c.id).join(", ")}.`,
    `Все citations в тексте и citationsUsed: ${labels.join(", ")}.`,
    "Логические переходы между абзацами.",
    "Строго JSON без markdown.",
  ];

  const userBrief = [
    ctx.title,
    ctx.topic,
    ctx.goal,
    ctx.scope,
    ctx.conclusion,
    ...ctx.structureDirectives,
  ].join("\n");

  return {
    systemRules,
    userBrief,
    jsonSchema:
      '{"generatedText":"...","sectionId":"...","citationsUsed":["[1]"],"claimsCovered":["claim-a"]}',
    structureMarkers: markers,
    minWords,
  };
}
