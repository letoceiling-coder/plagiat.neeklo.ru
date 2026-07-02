import type { WriterInput } from "../shared/types/writer-platform.types";
import type { WritingPackage } from "../shared/types/writing.types";
import { WRITER_MVP_PROMPT_VERSION } from "./writer-mvp.constants";
import { planSectionLength } from "./length-planner";
import { packWriterPrompt } from "./prompt-packing";
import { packWriterPromptContext } from "./context-compression";

export interface ClaudeWriterMessage {
  role: "system" | "user";
  content: string;
}

export function buildClaudeWriterMessages(
  writerInput: WriterInput,
  writingPackage: WritingPackage
): ClaudeWriterMessage[] {
  const plan = planSectionLength(writingPackage, writerInput);
  const packed = packWriterPrompt(writerInput, writingPackage, plan.minWords);
  const compressed = packWriterPromptContext(writerInput, writingPackage);

  const system = [
    `Ты — академический Writer для раздела ВКР. Prompt version: ${WRITER_MVP_PROMPT_VERSION}.`,
    ...packed.systemRules,
    `JSON schema: ${packed.jsonSchema}`,
  ].join("\n");

  const user = [
    compressed,
    "",
    "Section Plan brief:",
    packed.userBrief,
    "",
    `sectionId: ${writerInput.sectionId}`,
    `Минимум слов: ${plan.minWords}. Целевой объём: ${plan.targetWords}.`,
    `Структурные маркеры (обязательно в тексте): ${packed.structureMarkers.join(", ")}.`,
  ].join("\n");

  return [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
}
