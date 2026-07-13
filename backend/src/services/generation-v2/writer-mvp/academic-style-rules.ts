// @ts-nocheck
import type { WritingPackage } from "../shared/types/writing.types";

const ACADEMIC_CONNECTORS = [
  "Следует отметить",
  "На основании проведённого анализа",
  "В соответствии с методологией исследования",
  "С позиций системного подхода",
  "С учётом теоретических положений",
  "Эмпирические данные свидетельствуют о том, что",
  "Теоретический анализ показывает",
];

const EVIDENCE_PHRASES = [
  "по данным источника",
  "согласно исследованиям",
  "на основании обоснованных выводов",
  "что подтверждается ссылками на литературу",
];

export function pickAcademicConnector(index: number): string {
  return ACADEMIC_CONNECTORS[index % ACADEMIC_CONNECTORS.length];
}

export function pickEvidencePhrase(index: number): string {
  return EVIDENCE_PHRASES[index % EVIDENCE_PHRASES.length];
}

export function buildAcademicSentence(
  topic: string,
  claim: string,
  connectorIdx: number,
  evidenceIdx: number
): string {
  const connector = pickAcademicConnector(connectorIdx);
  const evidence = pickEvidencePhrase(evidenceIdx);
  return (
    `${connector}, предмет исследования «${topic}» рассматривается через призму утверждения: ${claim}. ` +
    `Данное положение, ${evidence}, формирует теоретическую основу раздела.`
  );
}

export function buildTransition(from: string, to: string): string {
  return `Переход от ${from} к ${to} обеспечивает логическую связность раздела и соответствует Section Plan.`;
}

export function getStructureMarkers(): string[] {
  return ["введение в тему", "теоретическая позиция", "выводы", "ссылки"];
}

export function buildStructureIntro(title: string, topic: string, goal: string, scope: string): string {
  return (
    `Введение в тему раздела «${title}» определяет место данного блока в структуре ВКР по теме «${topic}». ` +
    `Цель раздела — ${goal}. Объект исследования ограничен scope: ${scope}. ` +
    `Введение в тему формулирует актуальность, объект, предмет и метод исследования в границах Section Plan.`
  );
}

export function buildStructureTheory(claims: WritingPackage["claims"], terms: string[]): string {
  const claimTexts = claims.map((c) => c.text).join("; ");
  return (
    `Теоретическая позиция раздела опирается на утверждения: ${claimTexts}. ` +
    `Теоретический анализ раскрывает методологические основы и показатели эффективности. ` +
    `Применяются термины ${terms.slice(0, 4).join(", ")} для согласованности академического текста.`
  );
}

export function buildStructureConclusion(expectedConclusion: string, topic: string): string {
  return (
    `Выводы по разделу: ${expectedConclusion} ` +
    `Таким образом, результаты теоретического анализа по теме «${topic}» подтверждают заявленные положения ` +
    `и обеспечивают логическое завершение раздела без выхода за его границы.`
  );
}
