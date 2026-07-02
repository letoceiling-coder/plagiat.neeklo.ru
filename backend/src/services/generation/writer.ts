import { env } from "../../config/env";
import prisma from "../../lib/prisma";
import { chatCompletion } from "./llm";
import { getVerifiedSources } from "./source-research";
import { applyStrictFactGuardToSection } from "./fact-guard";
import { formatBibliographyGost } from "./bibliography";
import { buildInTextCitationGuide } from "./citations";
import { cleanSectionContent, finalizeSectionText } from "./text-cleanup";
import { normalizeTableData } from "./table-normalize";
import { extractMarkdownTables, toTableFigureData } from "./markdown-tables";
import {
  containsFigureJsonLeak,
  extractInlineFiguresJson,
  parseFiguresFromMarker,
  type ParsedFigure,
} from "./figures-json";
import { filterSourcesForTopic } from "./source-relevance";
import {
  buildCitationHint,
  extractResearchObjectRobust,
  isEmpiricalChapter,
  isTheoryChapter,
  polishAcademicStyle,
  stripAiCliches,
  stripForeignCompanies,
  stripWeakEmpiricalSentences,
  validateTableAgainstSources,
} from "./empirical-guard";
import type { ChartFigureData, TableFigureData } from "./types";

import { AP_BANNED_PHRASES } from "./ap-banned-phrases";

const BANNED_PHRASES = [
  "РїРѕРєР°Р·Р°РЅРѕ",
  "РѕС‚РјРµС‡Р°РµС‚СЃСЏ",
  "РґРµРјРѕРЅСЃС‚СЂРёСЂСѓРµС‚СЃСЏ",
  "С‚Р°РєРёРј РѕР±СЂР°Р·РѕРј",
  "СЃР»РµРґРѕРІР°С‚РµР»СЊРЅРѕ",
  "РІР°Р¶РЅС‹Рј Р°СЃРїРµРєС‚РѕРј СЏРІР»СЏРµС‚СЃСЏ",
  "РѕСЃРѕР±РѕРµ Р·РЅР°С‡РµРЅРёРµ РёРјРµРµС‚",
  "СЃР»РµРґСѓРµС‚ РѕС‚РјРµС‚РёС‚СЊ",
  "РјРѕР¶РЅРѕ СЃРґРµР»Р°С‚СЊ РІС‹РІРѕРґ",
  "РјРѕР¶РЅРѕ РїСЂРµРґРїРѕР»РѕР¶РёС‚СЊ",
  "РІРµСЂРѕСЏС‚РЅРѕ",
  "РІ РѕС‚РєСЂС‹С‚С‹С… РёСЃС‚РѕС‡РЅРёРєР°С… РѕС‚СЃСѓС‚СЃС‚РІСѓСЋС‚",
  "РЅРµ РѕР±РЅР°СЂСѓР¶РµРЅС‹ РїРѕРєР°Р·Р°С‚РµР»Рё",
  "РѕС‚СЃСѓС‚СЃС‚РІСѓСЋС‚ РґР°РЅРЅС‹Рµ",
  "РёРіСЂР°РµС‚ РІР°Р¶РЅСѓСЋ СЂРѕР»СЊ",
  "СЃРїРѕСЃРѕР±СЃС‚РІСѓРµС‚ СЂРѕСЃС‚Сѓ",
  "РѕР±РµСЃРїРµС‡РёРІР°РµС‚ СЂР°Р·РІРёС‚РёРµ",
  "РїРѕР·РІРѕР»СЏРµС‚ РїРѕРІС‹СЃРёС‚СЊ",
  "РїСЂР°РєС‚РёС‡РµСЃРєР°СЏ Р·РЅР°С‡РёРјРѕСЃС‚СЊ СЂРµР·СѓР»СЊС‚Р°С‚РѕРІ",
  "СЃРёСЃС‚РµРјРЅС‹Р№ РІР·РіР»СЏРґ",
  "РіР»СѓР±РѕРєРёР№ СЂР°Р·Р±РѕСЂ",
  "Р°РєС‚СѓР°Р»СЊРЅРѕСЃС‚СЊ С‚РµРјС‹ РёСЃСЃР»РµРґРѕРІР°РЅРёСЏ РѕР±СѓСЃР»РѕРІР»РµРЅР°",
  ...AP_BANNED_PHRASES.slice(0, 8),
].join(", ");

const STYLE_RULES = [
  "РџРёС€Рё СЃС‚СЂРѕРіРѕ РЅР° СЂСѓСЃСЃРєРѕРј Р°РєР°РґРµРјРёС‡РµСЃРєРѕРј СЏР·С‹РєРµ.",
  "Р‘РёР±Р»РёРѕРіСЂР°С„РёСЏ Рё С†РёС‚РёСЂРѕРІР°РЅРёРµ вЂ” РІ РїРµСЂРІСѓСЋ РѕС‡РµСЂРµРґСЊ РѕС‚РµС‡РµСЃС‚РІРµРЅРЅС‹Рµ Р°РІС‚РѕСЂС‹ (CyberLeninka, eLIBRARY, Р¶СѓСЂРЅР°Р»С‹ Р Р¤).",
  "Р—Р°СЂСѓР±РµР¶РЅС‹Рµ РёСЃС‚РѕС‡РЅРёРєРё вЂ” РЅРµ Р±РѕР»РµРµ 2вЂ“3 РґР»СЏ СЃСЂР°РІРЅРµРЅРёСЏ В«РІ РјРёСЂРѕРІРѕР№ РїСЂР°РєС‚РёРєРµВ»; РІ С‚РµРєСЃС‚Рµ вЂ” СЂСѓСЃСЃРєРёРµ С„Р°РјРёР»РёРё.",
  "Р—РђРџР Р•Р©Р•РќРћ РІС‹РґСѓРјС‹РІР°С‚СЊ С†РёС„СЂС‹, РїСЂРѕС†РµРЅС‚С‹, РІС‹СЂСѓС‡РєСѓ, KPI вЂ” С‡РёСЃР»Р° С‚РѕР»СЊРєРѕ РёР· С„СЂР°РіРјРµРЅС‚РѕРІ РёСЃС‚РѕС‡РЅРёРєРѕРІ.",
  "Р¦РёС‚РёСЂРѕРІР°РЅРёРµ вЂ” В«Р¤Р°РјРёР»РёСЏ (РіРѕРґ)В» С‚РѕР»СЊРєРѕ РЅР° СЂСѓСЃСЃРєРѕРј (РљРѕС‚Р»РµСЂ (2024), РЅРµ Kotler). Р—РђРџР Р•Р©Р•РќР« [N], SourceRef, Р»Р°С‚РёРЅСЃРєРёРµ С„Р°РјРёР»РёРё.",
  "РќРµ РєРѕРїРёСЂСѓР№ С„СЂР°Р·С‹ РёР· РёСЃС‚РѕС‡РЅРёРєР° РґР»РёРЅРЅРµРµ 5 СЃР»РѕРІ вЂ” РїРµСЂРµС„СЂР°Р·РёСЂСѓР№.",
  `Р—РђРџР Р•Р©Р•РќР«: ${BANNED_PHRASES}.`,
  "РўР°Р±Р»РёС†С‹ Рё РґРёР°РіСЂР°РјРјС‹ вЂ” С‚РѕР»СЊРєРѕ С‡РµСЂРµР· Р±Р»РѕРє FIGURES_JSON РІ РєРѕРЅС†Рµ (РЅРµ markdown, РЅРµ pipes |).",
  "Р§РµСЂРµРґСѓР№ РґР»РёРЅСѓ РїСЂРµРґР»РѕР¶РµРЅРёР№; 1вЂ“2 Р°РІС‚РѕСЂСЃРєРёС… Р·Р°РјРµС‡Р°РЅРёСЏ РґРѕРїСѓСЃС‚РёРјС‹.",
  "Р‘РµР· markdown; Р·Р°РіРѕР»РѕРІРѕРє СЂР°Р·РґРµР»Р° РЅРµ РїРѕРІС‚РѕСЂСЏР№.",
].join("\n");

const THEORY_RULES = [
  "Р“Р»Р°РІР° 1 вЂ” С‚РµРѕСЂРёСЏ. РЎСЂР°РІРЅРёРІР°Р№ РїРѕРґС…РѕРґС‹ РѕС‚РµС‡РµСЃС‚РІРµРЅРЅС‹С… Р°РІС‚РѕСЂРѕРІ РїРѕ РёРјРµРЅР°Рј РёР· РёСЃС‚РѕС‡РЅРёРєРѕРІ.",
  "РћСЃРЅРѕРІР° вЂ” СЂРѕСЃСЃРёР№СЃРєР°СЏ РЅР°СѓС‡РЅР°СЏ Р»РёС‚РµСЂР°С‚СѓСЂР°; Р·Р°СЂСѓР±РµР¶РЅС‹Рµ Р°РІС‚РѕСЂС‹ вЂ” С‚РѕР»СЊРєРѕ РґР»СЏ СЃСЂР°РІРЅРµРЅРёСЏ РѕРїС‹С‚Р° (1вЂ“2 СѓРїРѕРјРёРЅР°РЅРёСЏ).",
  "РЎСЂР°РІРЅРёС‚РµР»СЊРЅС‹Рµ С‚Р°Р±Р»РёС†С‹ вЂ” С‡РµСЂРµР· FIGURES_JSON (Р±РµР· С†РёС„СЂ). РќРµ РёСЃРїРѕР»СЊР·СѓР№ СЃР»Р°Р±СѓСЋ СЃС‚СЂСѓРєС‚СѓСЂСѓ В«РђРІС‚РѕСЂ | РџРѕРґС…РѕРґ | РћСЃРѕР±РµРЅРЅРѕСЃС‚РёВ», РµСЃР»Рё СЂР°Р·РґРµР» РЅРµ СЏРІР»СЏРµС‚СЃСЏ С‡РёСЃС‚Рѕ С‚РµРѕСЂРµС‚РёС‡РµСЃРєРёРј РѕР±Р·РѕСЂРѕРј.",
  "РќР°Р·РІР°РЅРёСЏ С‚Р°Р±Р»РёС† РґРѕР»Р¶РЅС‹ Р±С‹С‚СЊ РєРѕРЅРєСЂРµС‚РЅС‹РјРё РґР»СЏ СЂР°Р·РґРµР»Р° Рё С‚РµРјС‹: РЅРµ РїРѕРІС‚РѕСЂСЏР№ РѕР±С‰РёРµ РїРѕРґРїРёСЃРё РІСЂРѕРґРµ В«РЎСЂР°РІРЅРµРЅРёРµ РїРѕРґС…РѕРґРѕРІВ» РёР»Рё В«РњР°С‚СЂРёС†Р° С‚СЂРµР±РѕРІР°РЅРёР№ Рє СЃРёСЃС‚РµРјРµВ» Р±РµР· СѓС‚РѕС‡РЅРµРЅРёСЏ РѕР±СЉРµРєС‚Р° Р°РЅР°Р»РёР·Р°.",
  "РќРµ С†РёС‚РёСЂСѓР№ РёСЃС‚РѕС‡РЅРёРєРё РІРЅРµ С‚РµРјС‹ (РјРµРґРёС†РёРЅР°, Р±РёРѕСЌС‚РёРєР°, РіРµРѕРіСЂР°С„РёСЏ) вЂ” С‚РѕР»СЊРєРѕ СЌРєРѕРЅРѕРјРёРєР°/РїСЂР°РІРѕ/РјР°СЂРєРµС‚РёРЅРі РїРѕ С‚РµРјРµ.",
].join("\n");

const EMPIRICAL_RULES = [
  "РџСЂР°РєС‚РёС‡РµСЃРєР°СЏ РіР»Р°РІР°: С†РµРЅС‚СЂ вЂ” РѕР±СЉРµРєС‚ РёР· С‚РµРјС‹ Р’РљР  (РРџ, РћРћРћ Рё С‚.Рґ.).",
  "РћРїРёС€Рё РґРµСЏС‚РµР»СЊРЅРѕСЃС‚СЊ, СЃРїРµС†РёР°Р»РёР·Р°С†РёСЋ, СЂРµРіРёРѕРЅ, РєРѕРЅРєСѓСЂРµРЅС‚РЅСѓСЋ СЃСЂРµРґСѓ вЂ” РёР· С„СЂР°РіРјРµРЅС‚РѕРІ РёСЃС‚РѕС‡РЅРёРєРѕРІ РїРѕ РѕР±СЉРµРєС‚Сѓ РёР»Рё РѕС‚СЂР°СЃР»Рё.",
  "Р—РђРџР Р•Р©Р•РќРћ: В«РІ РѕС‚РєСЂС‹С‚С‹С… РёСЃС‚РѕС‡РЅРёРєР°С… РѕС‚СЃСѓС‚СЃС‚РІСѓСЋС‚В», В«РјРѕР¶РЅРѕ РїСЂРµРґРїРѕР»РѕР¶РёС‚СЊВ», В«РІРµСЂРѕСЏС‚РЅРѕВ», В«РІРѕР·РјРѕР¶РЅРѕВ».",
  "SWOT/PEST вЂ” РєР°С‡РµСЃС‚РІРµРЅРЅС‹Рµ С„Р°РєС‚РѕСЂС‹ РёР· РёСЃС‚РѕС‡РЅРёРєРѕРІ (Р±РµР· РІС‹РґСѓРјР°РЅРЅС‹С… С†РёС„СЂ), РїСЂРёРІСЏР·Р°РЅРЅС‹Рµ Рє РѕР±СЉРµРєС‚Сѓ.",
  "Р РµРєРѕРјРµРЅРґР°С†РёРё вЂ” РєРѕРЅРєСЂРµС‚РЅС‹Рµ РґР»СЏ РѕР±СЉРµРєС‚Р° РёР· С‚РµРјС‹, СЃ РѕР±РѕСЃРЅРѕРІР°РЅРёРµРј С‡РµСЂРµР· РІС‹СЏРІР»РµРЅРЅС‹Рµ РїСЂРѕР±Р»РµРјС‹.",
  "РќРµ РїРѕРґРјРµРЅСЏР№ РѕР±СЉРµРєС‚ РґСЂСѓРіРёРјРё РєРѕРјРїР°РЅРёСЏРјРё/РРџ РёР· СЃС‚Р°С‚РµР№.",
].join("\n");

const TABLE_JSON_HINT = [
  "Р’ РєРѕРЅС†Рµ С‚РµРєСЃС‚Р° РґРѕР±Р°РІСЊ Р±Р»РѕРє FIGURES_JSON (РѕС‚РґРµР»СЊРЅРѕР№ СЃС‚СЂРѕРєРѕР№, Р±РµР· РїРѕСЏСЃРЅРµРЅРёР№):",
  '[{"kind":"table","caption":"РљСЂРёС‚РµСЂРёРё РІС‹Р±РѕСЂР° Р°СЂС…РёС‚РµРєС‚СѓСЂС‹ РІРµР±-РїСЂРёР»РѕР¶РµРЅРёСЏ СѓС‡РµС‚Р° Р·Р°СЏРІРѕРє","ref":1,"headers":["РљСЂРёС‚РµСЂРёР№","РџСЂР°РєС‚РёС‡РµСЃРєРѕРµ Р·РЅР°С‡РµРЅРёРµ","Р РёСЃРє РїСЂРё РЅРµРІС‹РїРѕР»РЅРµРЅРёРё","РЎРїРѕСЃРѕР± РїСЂРѕРІРµСЂРєРё"],"rows":[["РќР°РґРµР¶РЅРѕСЃС‚СЊ Р°РІС‚РѕСЂРёР·Р°С†РёРё","Р Р°Р·РіСЂР°РЅРёС‡РµРЅРёРµ РґРѕСЃС‚СѓРїР° РїРѕР»СЊР·РѕРІР°С‚РµР»РµР№","РќРµСЃР°РЅРєС†РёРѕРЅРёСЂРѕРІР°РЅРЅРѕРµ РёР·РјРµРЅРµРЅРёРµ Р·Р°СЏРІРѕРє","РџСЂРѕРІРµСЂРєР° СЂРѕР»РµР№ Рё РїСЂР°РІ"]],"note":"РЎРѕСЃС‚Р°РІР»РµРЅРѕ Р°РІС‚РѕСЂРѕРј РЅР° РѕСЃРЅРѕРІРµ Р»РёС‚РµСЂР°С‚СѓСЂС‹"},{"kind":"chart","caption":"РћС†РµРЅРєР° Р·РЅР°С‡РёРјРѕСЃС‚Рё С„Р°РєС‚РѕСЂРѕРІ РєР°С‡РµСЃС‚РІР° СЃРёСЃС‚РµРјС‹ СѓС‡РµС‚Р° Р·Р°СЏРІРѕРє","ref":1,"type":"bar","labels":["РќР°РґРµР¶РЅРѕСЃС‚СЊ","РЈРґРѕР±СЃС‚РІРѕ","РЎРєРѕСЂРѕСЃС‚СЊ РѕР±СЂР°Р±РѕС‚РєРё"],"series":[{"name":"РћС†РµРЅРєР° РїРѕ РєР°С‡РµСЃС‚РІРµРЅРЅРѕР№ С€РєР°Р»Рµ 1вЂ“5","values":[5,4,4]}]}]',
  "РџРѕР»Рµ ref вЂ” РЅРѕРјРµСЂ РёСЃС‚РѕС‡РЅРёРєР°. note вЂ” РїРѕРґРїРёСЃСЊ РїРѕРґ С‚Р°Р±Р»РёС†РµР№. Р”Р»СЏ chart РёСЃРїРѕР»СЊР·СѓР№ С‚РѕР»СЊРєРѕ РѕР±РѕСЃРЅРѕРІР°РЅРЅС‹Рµ РєР°С‡РµСЃС‚РІРµРЅРЅС‹Рµ С€РєР°Р»С‹ 1вЂ“5 РёР»Рё С‡РёСЃР»Р° РёР· РёСЃС‚РѕС‡РЅРёРєРѕРІ. РќРµ РїРёС€Рё ref/sourceRef РІ РѕСЃРЅРѕРІРЅРѕРј С‚РµРєСЃС‚Рµ.",
  "Р—РђРџР Р•Р©Р•РќРћ: markdown-С‚Р°Р±Р»РёС†С‹ СЃ СЃРёРјРІРѕР»РѕРј | РІ С‚РµРєСЃС‚Рµ.",
  "Р—РђРџР Р•Р©Р•РќРћ: JSON-РјР°СЃСЃРёРІС‹ С‚Р°Р±Р»РёС†/РґРёР°РіСЂР°РјРј РІРЅСѓС‚СЂРё Р°Р±Р·Р°С†РµРІ вЂ” С‚РѕР»СЊРєРѕ РїРѕСЃР»Рµ СЃС‚СЂРѕРєРё FIGURES_JSON РІ СЃР°РјРѕРј РєРѕРЅС†Рµ.",
  "Р—РђРџР Р•Р©Р•РќРћ: РїРёСЃР°С‚СЊ СЃР»РѕРІРѕ json РїРµСЂРµРґ РјР°СЃСЃРёРІРѕРј.",
].join("\n");

const HUMAN_STYLE_GUARD = [
  "Anti-template style guard:",
  "- Do not start paragraphs with repeated connectors: 'РљР°Рє РѕС‚РјРµС‡Р°РµС‚', 'РљСЂРѕРјРµ С‚РѕРіРѕ', 'РЎР»РµРґСѓРµС‚ РѕС‚РјРµС‚РёС‚СЊ', 'РўР°РєРёРј РѕР±СЂР°Р·РѕРј', 'РЎР»РµРґРѕРІР°С‚РµР»СЊРЅРѕ'.",
  "- Vary paragraph logic: definition, problem, limitation, example, design decision, short conclusion.",
  "- If a term was already explained, continue with a concrete consequence, method, source limitation, or design choice.",
  "- Do not cite incomplete authors or initials-only names. If the source has no reliable author, cite by source title or publisher.",
  "- Every paragraph must add new information; remove filler and generic trend prose.",
].join("\n");

const LEGALTECH_ENGINEERING_RULES = [
  "Legaltech engineering requirement:",
  "- This topic is about developing an AI system for legal document preparation, not a general essay about AI.",
  "- Chapter 2 must define functional and non-functional requirements, user roles, document types, data inputs, legal constraints, quality criteria, and risks.",
  "- Chapter 3 must contain project artifacts: system modules, data flow, RAG/LLM pipeline, database entities, API endpoints, validation flow, interface scenarios, testing method, and implementation risks.",
  "- Tables should be analytical: model/tool comparison, requirements matrix, module responsibility matrix, API endpoint table, test scenario matrix, risk-control matrix.",
  "- Charts are allowed only when the method is named. Prefer tables and architecture descriptions over fake 1-5 charts.",
  "- Do not invent experimental numbers. If there is no real measurement, describe a proposed test protocol and mark values as planned criteria, not achieved facts.",
].join("\n");

const IT_ENGINEERING_RULES = [
  "IT/software engineering requirement:",
  "- This topic is about developing a concrete software system, not a general essay about digitalization or web technologies.",
  "- Chapter 2 must define stakeholders, user roles, functional and non-functional requirements, request lifecycle, data entities, integration constraints, security constraints, and current process problems.",
  "- Chapter 3 must contain project artifacts: architecture, modules, database entities, API endpoints, UI scenarios, validation rules, testing method, deployment plan, risks, and expected effect.",
  "- Tables should be engineering artifacts: requirements matrix, role/access matrix, request status model, module responsibility matrix, database entity table, API endpoint table, test scenario matrix, risk-control matrix.",
  "- Do not use 'Author | Approach | Features' tables for practical software chapters.",
  "- Do not invent measured KPI. If there is no real measurement, describe target criteria or planned evaluation method.",
].join("\n");

function isItSoftwareTopic(topic: string, domain?: string | null): boolean {
  return (
    domain === "it" ||
    /web|software|help\s?desk|service\s?desk|itsm|api|database|frontend|backend/i.test(topic) ||
    /РІРµР±|РїСЂРёР»РѕР¶РµРЅ|СЃРёСЃС‚РµРј|Р·Р°СЏРІРє|С‚РµС…РїРѕРґРґРµСЂР¶|С‚РµС…РЅРёС‡РµСЃРє|РїРѕРґРґРµСЂР¶Рє|СЂР°Р·СЂР°Р±РѕС‚Рє|Р°РІС‚РѕРјР°С‚РёР·Р°С†|РёРЅС„РѕСЂРјР°С†РёРѕРЅРЅ/i.test(topic)
  );
}

function buildTableJsonHint(topic: string, domain: string | null | undefined, sectionTitle: string): string {
  const baseHint = buildBaseTableJsonHint(topic, sectionTitle);
  if (isItSoftwareTopic(`${topic} ${sectionTitle}`, domain)) {
    return [
      baseHint,
      "For this IT/software topic, do not use weak 'Author | Approach | Features' tables in practical chapters.",
      "Every table caption must name the concrete artifact and the topic object, not just 'comparison' or 'matrix'.",
      "Prefer tables with these captions/columns when relevant:",
      'РњР°С‚СЂРёС†Р° С‚СЂРµР±РѕРІР°РЅРёР№ Рє РІРµР±-РїСЂРёР»РѕР¶РµРЅРёСЋ СѓС‡РµС‚Р° Р·Р°СЏРІРѕРє: ["РўСЂРµР±РѕРІР°РЅРёРµ","Р РѕР»СЊ РїРѕР»СЊР·РѕРІР°С‚РµР»СЏ","РќР°Р·РЅР°С‡РµРЅРёРµ","РљСЂРёС‚РµСЂРёР№ РїСЂРёРµРјРєРё"]',
      'Р–РёР·РЅРµРЅРЅС‹Р№ С†РёРєР» Р·Р°СЏРІРєРё С‚РµС…РЅРёС‡РµСЃРєРѕР№ РїРѕРґРґРµСЂР¶РєРё: ["РЎС‚Р°С‚СѓСЃ","РћС‚РІРµС‚СЃС‚РІРµРЅРЅС‹Р№","Р”РµР№СЃС‚РІРёРµ СЃРёСЃС‚РµРјС‹","РЈСЃР»РѕРІРёРµ РїРµСЂРµС…РѕРґР°"]',
      'РЎРѕСЃС‚Р°РІ РјРѕРґСѓР»РµР№ РІРµР±-РїСЂРёР»РѕР¶РµРЅРёСЏ: ["РњРѕРґСѓР»СЊ","Р¤СѓРЅРєС†РёРё","Р”Р°РЅРЅС‹Рµ","Р РµР·СѓР»СЊС‚Р°С‚ СЂР°Р±РѕС‚С‹"]',
      'РЎС‚СЂСѓРєС‚СѓСЂР° Р±Р°Р·С‹ РґР°РЅРЅС‹С… СЃРёСЃС‚РµРјС‹ СѓС‡РµС‚Р° Р·Р°СЏРІРѕРє: ["РЎСѓС‰РЅРѕСЃС‚СЊ","РљР»СЋС‡РµРІС‹Рµ РїРѕР»СЏ","РЎРІСЏР·Рё","РќР°Р·РЅР°С‡РµРЅРёРµ"]',
      'API РїСЂРѕРµРєС‚РёСЂСѓРµРјРѕРіРѕ РІРµР±-РїСЂРёР»РѕР¶РµРЅРёСЏ: ["РњРµС‚РѕРґ","РњР°СЂС€СЂСѓС‚","РќР°Р·РЅР°С‡РµРЅРёРµ","РџСЂР°РІР° РґРѕСЃС‚СѓРїР°"]',
      'РЎС†РµРЅР°СЂРёРё С‚РµСЃС‚РёСЂРѕРІР°РЅРёСЏ СЃРёСЃС‚РµРјС‹ СѓС‡РµС‚Р° Р·Р°СЏРІРѕРє: ["РЎС†РµРЅР°СЂРёР№","Р’С…РѕРґРЅС‹Рµ РґР°РЅРЅС‹Рµ","РћР¶РёРґР°РµРјС‹Р№ СЂРµР·СѓР»СЊС‚Р°С‚","РљСЂРёС‚РµСЂРёР№ СѓСЃРїРµС€РЅРѕСЃС‚Рё"]',
    ].join("\n");
  }
  if (domain === "legaltech" || /legaltech|СЋСЂРёРґ|РїСЂР°РІРѕРІ|РґРѕРіРѕРІРѕСЂ|РёСЃРє|РїСЂРµС‚РµРЅР·|РёСЃРєСѓСЃСЃС‚РІРµРЅРЅ|РР|AI/i.test(`${topic} ${sectionTitle}`)) {
    return [
      baseHint,
      "For this legaltech/software topic, do not use weak 'Author | Approach | Features' tables unless the section is purely theoretical.",
      "Prefer tables with these captions/columns when relevant:",
      'РњР°С‚СЂРёС†Р° С‚СЂРµР±РѕРІР°РЅРёР№ Рє СЃРёСЃС‚РµРјРµ: ["РўСЂРµР±РѕРІР°РЅРёРµ","РќР°Р·РЅР°С‡РµРЅРёРµ","РСЃС‚РѕС‡РЅРёРє С‚СЂРµР±РѕРІР°РЅРёСЏ","РљСЂРёС‚РµСЂРёР№ РїСЂРѕРІРµСЂРєРё"]',
      'РЎРѕСЃС‚Р°РІ РјРѕРґСѓР»РµР№ СЃРёСЃС‚РµРјС‹: ["РњРѕРґСѓР»СЊ","Р’С…РѕРґРЅС‹Рµ РґР°РЅРЅС‹Рµ","Р¤СѓРЅРєС†РёСЏ","Р РµР·СѓР»СЊС‚Р°С‚"]',
      'API РїСЂРѕРµРєС‚РёСЂСѓРµРјРѕР№ СЃРёСЃС‚РµРјС‹: ["РњРµС‚РѕРґ","РњР°СЂС€СЂСѓС‚","РќР°Р·РЅР°С‡РµРЅРёРµ","РћСЃРЅРѕРІРЅС‹Рµ РїРѕР»СЏ"]',
      'РЎС†РµРЅР°СЂРёРё С‚РµСЃС‚РёСЂРѕРІР°РЅРёСЏ: ["РЎС†РµРЅР°СЂРёР№","Р”РѕРєСѓРјРµРЅС‚","РџСЂРѕРІРµСЂСЏРµРјС‹Р№ СЂРёСЃРє","РћР¶РёРґР°РµРјС‹Р№ СЂРµР·СѓР»СЊС‚Р°С‚"]',
      'РЎСЂР°РІРЅРµРЅРёРµ РїРѕРґС…РѕРґРѕРІ LLM/RAG: ["РџРѕРґС…РѕРґ","РџСЂРµРёРјСѓС‰РµСЃС‚РІРѕ","РћРіСЂР°РЅРёС‡РµРЅРёРµ","РџСЂРёРјРµРЅРёРјРѕСЃС‚СЊ"]',
    ].join("\n");
  }
  return baseHint;
}

function buildBaseTableJsonHint(topic: string, sectionTitle: string): string {
  const safeTopic = topic.replace(/"/g, "'").slice(0, 140);
  const safeSection = sectionTitle.replace(/"/g, "'").slice(0, 120);
  return [
    "В конце текста добавь блок FIGURES_JSON, только если таблица или рисунок действительно усиливает данный раздел.",
    "Блок должен быть отдельной строкой в самом конце; без markdown-таблиц, pipes |, пояснений, слова json и служебных маркеров в основном тексте.",
    "Пример нейтральной таблицы, которую нужно адаптировать строго под текущую тему и раздел:",
    `[{"kind":"table","caption":"Аналитические параметры раздела: ${safeSection}","ref":1,"headers":["Аспект анализа","Содержание","Значение для темы","Источник/основание"],"rows":[["Объект рассмотрения","${safeTopic}","Связывает выводы раздела с темой ВКР","Составлено автором на основе проверенных источников"]],"note":"Составлено автором на основе анализа проверенных источников"}]`,
    "Если раздел не требует таблицы, не добавляй FIGURES_JSON.",
    "Запрещено переносить примеры из другой предметной области: веб-приложения, авторизация, API, заявки, склад, CRM, суды и т.п. допустимы только когда они прямо входят в тему ВКР.",
  ].join("\n");
}

export async function writeSection(sectionId: string) {
  const section = await prisma.generationSection.findUnique({
    where: { id: sectionId },
    include: { project: true },
  });
  if (!section) throw new Error("Section not found");

  await prisma.generationSection.update({
    where: { id: sectionId },
    data: { status: "writing" },
  });

  const allSources = await getVerifiedSources(section.projectId);
  const sources = filterSourcesForTopic(
    allSources,
    section.project.topic,
    section.project.domain ?? "general"
  );

  if (section.kind === "bibliography") {
    const text = formatBibliographyGost(allSources);
    await prisma.generationSection.update({
      where: { id: sectionId },
      data: { content: text, status: "done", sourceIds: allSources.map((s) => s.id) },
    });
    return text;
  }

  const researchObject = extractResearchObjectRobust(section.project.topic);
  const sourceBriefs = sources.map((s) => ({
    authors: s.authors,
    title: s.title,
    year: s.year,
    parsedExcerpt: s.parsedExcerpt,
  }));

  const brief = sources.slice(0, 20).map((s, i) => {
    const ex = s.parsedExcerpt ? `\n   Р¤СЂР°РіРјРµРЅС‚: ${s.parsedExcerpt.slice(0, 500)}` : "";
    return `${i + 1}. ${s.authors.join(", ") || "вЂ”"}. ${s.title}. ${s.year ?? "Р±.Рі."}.${ex}`;
  }).join("\n");

  const system = buildSystemPrompt(section, researchObject, section.project.topic, section.project.domain);
  const user = [
    `РўРµРјР° Р’РљР : В«${section.project.topic}В»`,
    researchObject ? `РћР±СЉРµРєС‚ РёСЃСЃР»РµРґРѕРІР°РЅРёСЏ: ${researchObject}` : "",
    `Р Р°Р·РґРµР»: ${section.title}`,
    `Р¦РµР»РµРІРѕР№ РѕР±СЉС‘Рј: ~${section.targetWords} СЃР»РѕРІ`,
    "",
    "РљР°Рє С†РёС‚РёСЂРѕРІР°С‚СЊ:",
    buildInTextCitationGuide(sourceBriefs),
    "",
    "РСЃС‚РѕС‡РЅРёРєРё (РёСЃРїРѕР»СЊР·СѓР№ С‚РѕР»СЊРєРѕ СЌС‚Рё):",
    brief,
    "",
    buildTableJsonHint(section.project.topic, section.project.domain, section.title),
  ]
    .filter(Boolean)
    .join("\n");

  const raw = await chatCompletion(
    env.genModelWrite,
    [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    {
      temperature: 0.62,
      maxTokens: 8192,
      projectId: section.projectId,
      purpose: "write",
    }
  );

  let { text: rawText, figures } = splitFigures(raw, sourceBriefs);

  const inlineFigures = extractInlineFiguresJson(rawText);
  rawText = inlineFigures.text;
  for (const pf of inlineFigures.figures) {
    const stored = toStoredFigure(pf, sourceBriefs);
    if (stored) figures.push(stored);
  }

  const mdExtract = extractMarkdownTables(rawText);
  rawText = mdExtract.text;
  for (const mt of mdExtract.tables) {
    figures.push({
      kind: "table",
      caption: mt.caption,
      data: toTableFigureData(mt),
    });
  }

  let text = cleanSectionContent(rawText, section.title);
  text = stripWeakEmpiricalSentences(stripAiCliches(polishAcademicStyle(text)));

  if (isEmpiricalChapter(section.chapterNum, section.title) && researchObject) {
    text = stripForeignCompanies(text, researchObject);
  }

  const { cleaned } = await import("./fact-guard").then((m) =>
    m.strictFactGuard(section.projectId, text)
  );
  text = finalizeSectionText(cleaned, section.title);

  await prisma.generationSection.update({
    where: { id: sectionId },
    data: {
      content: text,
      status: "done",
      sourceIds: sources.slice(0, 15).map((s) => s.id),
    },
  });

  if (figures.length) {
    const existing = await prisma.generationFigure.count({ where: { projectId: section.projectId } });
    for (let i = 0; i < figures.length; i++) {
      const f = figures[i];
      await prisma.generationFigure.create({
        data: {
          projectId: section.projectId,
          kind: f.kind,
          caption: f.caption,
          number: existing + i + 1,
          sectionId: section.id,
          dataJson: f.data as object,
          sortOrder: existing + i,
        },
      });
    }
  }

  return text;
}

function buildSystemPrompt(
  section: { kind: string; chapterNum: number | null; title: string },
  researchObject: string | null,
  topic?: string,
  domain?: string | null
): string {
  const legaltech =
    domain === "legaltech" ||
    /legaltech|СЋСЂРёРґ|РїСЂР°РІРѕРІ|РґРѕРіРѕРІРѕСЂ|РёСЃРє|РїСЂРµС‚РµРЅР·|РёСЃРєСѓСЃСЃС‚РІРµРЅРЅ|РР|AI/i.test(`${topic ?? ""} ${section.title}`);
  const itSoftware = isItSoftwareTopic(`${topic ?? ""} ${section.title}`, domain);
  const shared = [STYLE_RULES, HUMAN_STYLE_GUARD, legaltech ? LEGALTECH_ENGINEERING_RULES : "", itSoftware ? IT_ENGINEERING_RULES : ""]
    .filter(Boolean)
    .join("\n\n");

  if (section.kind === "introduction") return [INTRO_PROMPT, shared].join("\n\n");
  if (section.kind === "conclusion") return [CONCLUSION_PROMPT, shared].join("\n\n");
  if (section.kind === "chapter_summary") {
    return ["Р’С‹РІРѕРґС‹ РїРѕ РіР»Р°РІРµ вЂ” С‚РѕР»СЊРєРѕ РїРѕ СѓР¶Рµ РёР·Р»РѕР¶РµРЅРЅРѕРјСѓ, Р±РµР· РЅРѕРІС‹С… С†РёС„СЂ.", shared].join("\n");
  }
  if (isTheoryChapter(section.chapterNum)) {
    return [SECTION_PROMPT, THEORY_RULES, shared].join("\n\n");
  }
  if (isEmpiricalChapter(section.chapterNum, section.title)) {
    return [
      SECTION_PROMPT,
      EMPIRICAL_RULES,
      shared,
      researchObject ? `РћР±СЉРµРєС‚: ${researchObject}. РђРЅР°Р»РёР·РёСЂСѓР№ С‚РѕР»СЊРєРѕ РµРіРѕ.` : "",
    ]
      .filter(Boolean)
      .join("\n\n");
  }
  return `${SECTION_PROMPT}\n${shared}`;
}

function splitFigures(
  raw: string,
  sources: Array<{ authors: string[]; title: string; year: number | null; parsedExcerpt: string | null }>
): {
  text: string;
  figures: Array<{ kind: string; caption: string; data: TableFigureData | ChartFigureData }>;
} {
  const { text, figures: parsed } = parseFiguresFromMarker(raw);
  const figures: Array<{ kind: string; caption: string; data: TableFigureData | ChartFigureData }> = [];

  for (const pf of parsed) {
    const stored = toStoredFigure(pf, sources);
    if (stored) figures.push(stored);
  }

  return { text, figures };
}

function toStoredFigure(
  pf: ParsedFigure,
  sources: Array<{ authors: string[]; title: string; year: number | null; parsedExcerpt: string | null }>
): { kind: string; caption: string; data: TableFigureData | ChartFigureData } | null {
  if (pf.kind === "chart") {
    return { kind: "chart", caption: pf.caption, data: pf.data as ChartFigureData };
  }

  const table = pf.data as TableFigureData;
  const check = validateTableAgainstSources(
    table.headers,
    table.rows,
    sources,
    pf.ref,
    table.formula
  );
  if (!check.ok) return null;

  const caption = pf.caption || "РўР°Р±Р»РёС†Р°";
  return {
    kind: "table",
    caption: check.sourceNote ? `${caption}. ${check.sourceNote}` : caption,
    data: {
      ...table,
      sourceRef: pf.ref,
      sourceNote: check.sourceNote,
      formula: table.formula,
    },
  };
}

const INTRO_PROMPT = [
  "РќР°РїРёС€Рё Р’Р’Р•Р”Р•РќРР• (~800вЂ“1000 СЃР»РѕРІ) РїРѕ РјРµС‚РѕРґРёС‡РєРµ Synergy.",
  STYLE_RULES,
  "Р‘Р»РѕРєРё: РђРєС‚СѓР°Р»СЊРЅРѕСЃС‚СЊвЂ¦; РЎС‚РµРїРµРЅСЊ СЂР°Р·СЂР°Р±РѕС‚Р°РЅРЅРѕСЃС‚РёвЂ¦; РћР±СЉРµРєС‚вЂ¦; РџСЂРµРґРјРµС‚вЂ¦; Р¦РµР»СЊвЂ¦; Р—Р°РґР°С‡РёвЂ¦; РњРµС‚РѕРґС‹вЂ¦; РРЅС„РѕСЂРјР°С†РёРѕРЅРЅР°СЏ Р±Р°Р·Р°; РџСЂР°РєС‚РёС‡РµСЃРєР°СЏ Р·РЅР°С‡РёРјРѕСЃС‚СЊвЂ¦; РЎС‚СЂСѓРєС‚СѓСЂР°вЂ¦",
].join("\n");

const CONCLUSION_PROMPT = [
  "Р—РђРљР›Р®Р§Р•РќРР•: РёС‚РѕРіРё РїРѕ РіР»Р°РІР°Рј, РґРѕСЃС‚РёР¶РµРЅРёРµ С†РµР»Рё. Р‘РµР· РЅРѕРІС‹С… С†РёС„СЂ Рё С‚Р°Р±Р»РёС†.",
  STYLE_RULES,
].join("\n");

const SECTION_PROMPT = "РќР°РїРёС€Рё Р°РєР°РґРµРјРёС‡РµСЃРєРёР№ СЂР°Р·РґРµР» Р’РљР . РђСЂРіСѓРјРµРЅС‚Р°С†РёСЏ С‡РµСЂРµР· РёРјРµРЅР° Р°РІС‚РѕСЂРѕРІ Рё РїСЂРѕРІРµСЂСЏРµРјС‹Рµ С„Р°РєС‚С‹.";

export async function auditSectionStrict(sectionId: string): Promise<boolean> {
  const section = await prisma.generationSection.findUnique({ where: { id: sectionId } });
  if (!section?.content || section.kind === "bibliography") return true;

  const llmOk = await auditSection(sectionId);
  const guarded = await applyStrictFactGuardToSection(
    section.projectId,
    sectionId,
    section.content
  );

  if (guarded !== section.content) {
    await prisma.generationSection.update({
      where: { id: sectionId },
      data: { content: guarded },
    });
  }

  const badPhrases = /SourceRef|sourceRef|РІ РѕС‚РєСЂС‹С‚С‹С… РёСЃС‚РѕС‡РЅРёРєР°С… РѕС‚СЃСѓС‚СЃС‚РІ|РјРѕР¶РЅРѕ РїСЂРµРґРїРѕР»РѕР¶РёС‚СЊ/i;
  const final = await prisma.generationSection.findUnique({ where: { id: sectionId } });
  const contentOk =
    Boolean(final?.content && !badPhrases.test(final.content)) &&
    !containsFigureJsonLeak(final?.content ?? "");

  return llmOk && contentOk && (guarded.length >= (section.content?.length ?? 0) * 0.65);
}

export async function auditSection(sectionId: string): Promise<boolean> {
  const section = await prisma.generationSection.findUnique({
    where: { id: sectionId },
    include: { project: true },
  });
  if (!section?.content) return true;

  const researchObject = extractResearchObjectRobust(section.project.topic);

  const raw = await chatCompletion(
    env.genModelAudit,
    [
      {
        role: "system",
        content: [
          "РўС‹ РЅР°СѓС‡РЅС‹Р№ СЂСѓРєРѕРІРѕРґРёС‚РµР»СЊ. РџСЂРѕРІРµСЂСЊ СЂР°Р·РґРµР» РїРµСЂРµРґ Р·Р°С‰РёС‚РѕР№ Р’РљР .",
          "РџСЂРѕРІР°Р», РµСЃР»Рё: SourceRef/sourceRef РІ С‚РµРєСЃС‚Рµ; markdown-С‚Р°Р±Р»РёС†С‹ СЃ |; С„СЂР°Р·С‹ В«РѕС‚СЃСѓС‚СЃС‚РІСѓСЋС‚ РґР°РЅРЅС‹РµВ», В«РјРѕР¶РЅРѕ РїСЂРµРґРїРѕР»РѕР¶РёС‚СЊВ»;",
          "РёСЃС‚РѕС‡РЅРёРєРё РЅРµ РїРѕ С‚РµРјРµ (РјРµРґРёС†РёРЅР°, Р±РёРѕСЌС‚РёРєР°); РЅРµС‚ Р°РЅР°Р»РёР·Р° РѕР±СЉРµРєС‚Р° РёСЃСЃР»РµРґРѕРІР°РЅРёСЏ.",
          researchObject ? `РћР±СЉРµРєС‚: ${researchObject}` : "",
          'JSON: {"ok":true} РёР»Рё {"ok":false,"issues":["..."]}',
        ].join("\n"),
      },
      { role: "user", content: section.content.slice(0, 6000) },
    ],
    {
      temperature: 0.1,
      maxTokens: 512,
      json: true,
      projectId: section.projectId,
      purpose: "audit",
    }
  );

  try {
    const p = JSON.parse(raw) as { ok?: boolean };
    return p.ok !== false;
  } catch {
    return true;
  }
}

