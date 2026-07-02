import type { ReportData, ReportFragment, ReportSource } from "./types";
import type { AiDetectionSummary } from "../antiplagiat/types";

const TYPE_LABEL: Record<string, string> = {
  match: "Совпадение",
  citation: "Цитирование",
  ai: "ИИ-маркер",
};

const TECHNIQUE_LABEL: Record<string, string> = {
  synonymize: "Синонимизация",
  restructure: "Перестройка структуры",
  humanize: "Гуманизация",
  mixed: "Комплексная обработка",
};

const MODE_LABEL: Record<string, string> = {
  uniqueness: "Повышение уникальности",
  deai: "Удаление AI-контента",
  full: "Комплексный режим",
  check_only: "Только проверка",
};

const AI_VERDICT_LABEL: Record<string, string> = {
  low: "Низкая вероятность ИИ-генерации",
  medium: "Умеренные признаки ИИ-генерации",
  high: "Высокая вероятность ИИ-генерации",
};

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function pct(n: number): string {
  return (n ?? 0).toFixed(2).replace(".", ",") + "%";
}

function intPct(n: number): string {
  return `${Math.round(n ?? 0)}%`;
}

function boolLabel(v: boolean | undefined): string {
  return v ? "есть" : "нет";
}

function ringDashboard(d: ReportData): string {
  const s = d.after;
  const ai = s.aiScore ?? 0;
  const rings = [
    { label: "Оригинальность", value: s.originality, color: "#16a34a", cls: "ok" },
    { label: "Заимствования", value: s.matches, color: "#dc2626", cls: "bad" },
    { label: "ИИ-маркеры", value: ai, color: ai >= 55 ? "#7c3aed" : ai >= 25 ? "#f59e0b" : "#16a34a", cls: "ai" },
    { label: "Самоцитирования", value: s.selfCitations, color: "#94a3b8", cls: "muted" },
  ];
  return `<div class="rings">
    ${rings
      .map(
        (r) => `<div class="ring-card">
          <div class="ring ${r.cls}" style="--p:${Math.max(0, Math.min(100, r.value))};--c:${r.color}">
            <span>${intPct(r.value)}</span>
          </div>
          <div class="ring-label">${esc(r.label)}</div>
        </div>`
      )
      .join("")}
  </div>`;
}

function expertConclusion(d: ReportData): string {
  const s = d.after;
  const ai = s.aiScore ?? 0;
  const status =
    s.originality >= 80 && ai < 35
      ? "Документ выглядит устойчиво: оригинальность высокая, выраженных признаков ИИ немного."
      : s.originality >= 65
        ? "Документ можно дорабатывать точечно: базовая оригинальность приемлемая, но есть зоны риска."
        : "Документ требует доработки: доля совпадений и шаблонных фрагментов повышена.";
  const aiText =
    ai >= 55
      ? "Вероятность ИИ-генерации высокая: рекомендуется ручная переработка шаблонных абзацев и усложнение авторской аргументации."
      : ai >= 25
        ? "Есть умеренные признаки ИИ: стоит проверить выделенные предложения и снизить повторяемость связок/клише."
        : "Критических признаков ИИ-генерации не выявлено.";
  const sources = (d.sourcesDetailed ?? []).length;
  return `<div class="conclusion">
    <div class="conclusion-title">Экспертное заключение</div>
    <div>${esc(status)}</div>
    <div>${esc(aiText)}</div>
    <div>Отчет построен по фактическому тексту документа: ${d.documentInfo.wordCount.toLocaleString("ru-RU")} слов, ${d.documentInfo.sentenceCount.toLocaleString("ru-RU")} предложений, источников/модулей совпадений: ${sources}.</div>
  </div>`;
}

function aiMarkersSummary(ai: AiDetectionSummary | undefined): string {
  if (!ai) return "";
  const map = {
    linguistic: ["perplexity", "transitions"],
    structural: ["burstiness", "uniformity"],
    stylistic: ["punctuation"],
    statistical: ["diversity", "repetition"],
  };
  const labels: Record<string, { name: string; desc: string }> = {
    linguistic: { name: "Лингвистические маркеры", desc: "клише, связки-переходы, канцелярит" },
    structural: { name: "Структурные шаблоны", desc: "ровность предложений, однотипные зачины" },
    stylistic: { name: "Стилистические особенности", desc: "бедность пунктуации, сглаженный стиль" },
    statistical: { name: "Статистические метрики", desc: "TTR, самоповтор устойчивых фраз" },
  };
  const rows = Object.entries(map)
    .map(([key, signalKeys]) => {
      const selected = ai.signals.filter((s) => signalKeys.includes(s.key));
      const score = selected.length
        ? selected.reduce((a, s) => a + s.score, 0) / selected.length
        : 0;
      const hits = selected.filter((s) => s.score >= 0.25).length;
      const l = labels[key];
      return `<tr>
        <td>${esc(l.name)}</td>
        <td class="cat-score">${intPct(score * 100)}</td>
        <td>${esc(l.desc)} · сработало маркеров: ${hits}</td>
      </tr>`;
    })
    .join("");
  const triggered = ai.signals
    .filter((s) => s.score >= 0.2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 7)
    .map((s) => `<li><b>${esc(s.label)}</b>: ${s.value} ${esc(s.unit)} — ${esc(s.detail)}</li>`)
    .join("");
  return `<div class="marker-box">
    <div class="marker-title">Объяснение детектора ИИ</div>
    <div class="marker-result ${ai.verdict}">Результат: ${esc(AI_VERDICT_LABEL[ai.verdict])} · вероятность ИИ ${pct(ai.aiScore)} · достоверность ${ai.confidence}%</div>
    <table class="cat-table"><thead><tr><th>Категория</th><th>Балл</th><th>Описание</th></tr></thead><tbody>${rows}</tbody></table>
    ${triggered ? `<div class="triggered-title">Сработавшие маркеры</div><ul class="triggered">${triggered}</ul>` : ""}
  </div>`;
}

function textStatistics(d: ReportData): string {
  return `<div class="text-stats">
    <div class="stat"><span>Слов:</span><b>${d.documentInfo.wordCount.toLocaleString("ru-RU")}</b></div>
    <div class="stat"><span>Предложений:</span><b>${d.documentInfo.sentenceCount.toLocaleString("ru-RU")}</b></div>
    <div class="stat"><span>Абзацев:</span><b>${(d.documentInfo.paragraphCount ?? 0).toLocaleString("ru-RU")}</b></div>
    <div class="stat"><span>Средняя длина предложения:</span><b>${(d.documentInfo.avgSentenceWords ?? 0).toLocaleString("ru-RU")} слов</b></div>
    <div class="stat"><span>Лексическое разнообразие (TTR):</span><b>${pct(d.documentInfo.lexicalDiversity ?? 0)}</b></div>
    <div class="stat"><span>Личные местоимения:</span><b>${boolLabel(d.documentInfo.personalPronouns)}</b></div>
  </div>`;
}

function processingProvider(d: ReportData): string {
  return d.mode === "check_only" ? "не выполнялся, режим только проверки" : d.providerAi;
}

/* Пять показателей в стиле interun.antiplagiat.ru (+ модуль ИИ). */
function metricsRow(
  label: string,
  s: { originality: number; matches: number; citations: number; selfCitations: number; aiScore?: number }
): string {
  const aiVal = s.aiScore ?? 0;
  const aiClass = aiVal >= 55 ? "metric-ai-high" : aiVal >= 25 ? "metric-ai-mid" : "metric-ai-low";
  return `
  <div class="metrics-block">
    <div class="metrics-label">${esc(label)}</div>
    <div class="metrics-grid">
      <div class="metric metric-orig"><div class="metric-val">${pct(s.originality)}</div><div class="metric-name">Оригинальность</div></div>
      <div class="metric metric-match"><div class="metric-val">${pct(s.matches)}</div><div class="metric-name">Совпадения</div></div>
      <div class="metric metric-cite"><div class="metric-val">${pct(s.citations)}</div><div class="metric-name">Цитирования</div></div>
      <div class="metric metric-self"><div class="metric-val">${pct(s.selfCitations)}</div><div class="metric-name">Самоцитирования</div></div>
      <div class="metric ${aiClass}"><div class="metric-val">${pct(aiVal)}</div><div class="metric-name">Подозрение на ИИ</div></div>
    </div>
  </div>`;
}

function fragmentBlock(f: ReportFragment): string {
  const badge =
    f.type === "ai" ? "badge-ai" : f.type === "citation" ? "badge-cite" : "badge-match";
  return `
    <div class="frag">
      <div class="frag-head">
        <span class="badge ${badge}">${TYPE_LABEL[f.type]}</span>
        <span class="frag-pct">${pct(f.percent)}</span>
        ${f.sourceName ? `<span class="frag-src">${esc(f.sourceName)}</span>` : ""}
        <span class="frag-status ${f.resolved ? "ok" : "no"}">${f.resolved ? "Переработано" : "Без изменений"}</span>
      </div>
      <div class="frag-reason">${esc(f.reason)}</div>
      <div class="frag-text frag-before">${esc(f.text)}</div>
      ${
        f.resolved && f.afterText
          ? `<div class="frag-arrow">→ ${esc(TECHNIQUE_LABEL[f.technique || ""] || "рерайт")}</div>
             <div class="frag-text frag-after">${esc(f.afterText)}</div>`
          : ""
      }
    </div>`;
}

/* Расширенная таблица источников (как в отчёте Антиплагиат). */
function sourcesTable(sources: ReportSource[]): string {
  if (!sources.length) {
    return `<table><tbody><tr><td style="color:#888">Источники совпадений не обнаружены</td></tr></tbody></table>`;
  }
  const rows = sources
    .map(
      (s) => `<tr>
        <td class="src-num">[${String(s.num).padStart(2, "0")}]</td>
        <td class="src-pct">${pct(s.shareInText)}</td>
        <td class="src-pct">${s.shareInReport != null ? pct(s.shareInReport) : "—"}</td>
        <td>${esc(s.name)}${s.url ? `<br/><span class="src-url">${esc(s.url)}</span>` : ""}</td>
        <td class="src-mod">${esc(s.module ?? "—")}</td>
        <td>${esc(s.note ?? "")}</td>
      </tr>`
    )
    .join("");
  return `<table>
    <thead><tr>
      <th>№</th><th class="src-pct">Доля в тексте</th><th class="src-pct">Доля в отчёте</th>
      <th>Источник</th><th>Модуль поиска</th><th>Комментарий</th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

/* Блок модуля определения ИИ: вердикт, шкала, сигналы, подозрительные предложения. */
function aiSection(ai: AiDetectionSummary | undefined, label: string): string {
  if (!ai) return "";
  const verdictClass = ai.verdict === "high" ? "ai-high" : ai.verdict === "medium" ? "ai-mid" : "ai-low";
  const bars = ai.signals
    .map((sig) => {
      const w = Math.round(sig.score * 100);
      const lvl = sig.score >= 0.6 ? "bar-high" : sig.score >= 0.3 ? "bar-mid" : "bar-low";
      return `<div class="sig">
        <div class="sig-head"><span class="sig-name">${esc(sig.label)}</span>
          <span class="sig-val">${sig.value} ${esc(sig.unit)}</span></div>
        <div class="sig-track"><div class="sig-fill ${lvl}" style="width:${w}%"></div></div>
        <div class="sig-detail">${esc(sig.detail)}</div>
      </div>`;
    })
    .join("");

  const flagged = ai.suspiciousSentences.length
    ? `<div class="ai-flagged-title">Предложения с признаками ИИ (${ai.suspiciousSentences.length}):</div>` +
      ai.suspiciousSentences
        .slice(0, 12)
        .map(
          (s) => `<div class="ai-sent">
            <span class="ai-sent-score">${s.score}%</span>
            <span class="ai-sent-reason">${esc(s.reason)}</span>
            <div class="ai-sent-text">${esc(s.text)}</div>
          </div>`
        )
        .join("")
    : `<div class="ai-clean">Предложений с явными признаками генерации не выявлено.</div>`;

  return `
  <div class="ai-block">
    <div class="ai-summary ${verdictClass}">
      <div class="ai-score">${pct(ai.aiScore)}</div>
      <div class="ai-meta">
        <div class="ai-label">${esc(label)} · модуль определения ИИ</div>
        <div class="ai-verdict">${esc(AI_VERDICT_LABEL[ai.verdict])}</div>
        <div class="ai-conf">Достоверность оценки: ${ai.confidence}%</div>
      </div>
    </div>
    <div class="sig-grid">${bars}</div>
    ${flagged}
  </div>`;
}

/*
 * Расширенный PDF-отчёт в стиле Антиплагиат ВУЗ (interun.antiplagiat.ru):
 * 5 показателей (вкл. модуль ИИ), параметры проверки, модули поиска,
 * полная таблица источников, детектор ИИ с разбором сигналов,
 * тепловая карта по разделам, пофрагментный разбор и итоги рерайта.
 */
export function renderReportHtml(d: ReportData): string {
  const deltaSign = d.delta.originality >= 0 ? "+" : "";
  const aiDeltaSign = (d.delta.aiScore ?? 0) <= 0 ? "" : "+";
  return `<!doctype html>
<html lang="ru"><head><meta charset="utf-8" />
<style>
  * { box-sizing: border-box; }
  body { font-family: Arial, 'Segoe UI', sans-serif; color: #222; margin: 0; font-size: 11px; line-height: 1.45; }
  .page { padding: 26px 30px; max-width: 940px; }
  .ap-header { border-bottom: 3px solid #0066cc; padding-bottom: 12px; margin-bottom: 14px; display:flex; justify-content:space-between; align-items:flex-end; }
  .ap-header h1 { font-size: 20px; margin: 0; color: #0066cc; font-weight: 700; }
  .ap-header .sub { font-size: 11px; color: #666; margin-top: 4px; }
  .ap-badge { font-size: 9px; color:#0066cc; border:1px solid #0066cc; border-radius:4px; padding:3px 8px; }
  .doc-title { font-size: 15px; font-weight: 700; margin: 10px 0 2px; }
  .doc-author { font-size: 12px; color: #444; margin-bottom: 10px; }
  .rings { display:grid; grid-template-columns:repeat(4,1fr); gap:12px; margin:14px 0 10px; }
  .ring-card { text-align:center; border:1px solid #e5e7eb; border-radius:8px; padding:10px 8px; background:#fff; }
  .ring { --p:0; --c:#2563eb; width:92px; height:92px; margin:0 auto 6px; border-radius:50%;
    background:conic-gradient(var(--c) calc(var(--p) * 1%), #e5e7eb 0);
    display:flex; align-items:center; justify-content:center; position:relative; }
  .ring:after { content:""; position:absolute; inset:11px; border-radius:50%; background:#fff; box-shadow:inset 0 0 0 1px #eef2f7; }
  .ring span { position:relative; z-index:1; font-size:19px; font-weight:800; color:#111827; }
  .ring-label { font-size:10px; font-weight:700; color:#4b5563; }
  .conclusion { border-left:4px solid #2563eb; background:#f8fbff; border-radius:0 6px 6px 0; padding:10px 12px; margin:10px 0 12px; font-size:10.5px; color:#334155; }
  .conclusion div { margin:2px 0; }
  .conclusion-title { font-size:12px; font-weight:800; color:#1d4ed8; margin-bottom:4px !important; }
  h2 { font-size: 13px; font-weight: 700; color: #0066cc; margin: 18px 0 8px; text-transform: uppercase; letter-spacing: 0.03em; border-bottom:1px solid #e3e9f2; padding-bottom:4px; }
  .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 20px; font-size: 10px; background: #f7f9fc; border: 1px solid #dde4ee; padding: 10px 12px; border-radius: 4px; }
  .info-grid span { color: #666; }
  .text-stats { display:grid; grid-template-columns:1fr 1fr; gap:5px 18px; background:#fff; border:1px solid #e5e7eb; border-radius:6px; padding:9px 11px; font-size:10px; }
  .stat { display:flex; justify-content:space-between; gap:10px; border-bottom:1px dashed #edf2f7; padding-bottom:3px; }
  .stat span { color:#64748b; }
  .stat b { color:#111827; }
  .metrics-block { margin: 10px 0; }
  .metrics-label { font-size: 11px; font-weight: 700; color: #444; margin-bottom: 6px; }
  .metrics-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 7px; }
  .metric { text-align: center; padding: 9px 5px; border-radius: 6px; border: 1px solid #e0e0e0; }
  .metric-val { font-size: 19px; font-weight: 800; line-height: 1.1; }
  .metric-name { font-size: 8.5px; color: #555; margin-top: 4px; }
  .metric-orig { background: #e8f4fd; border-color: #0066cc; }
  .metric-orig .metric-val { color: #0066cc; }
  .metric-match { background: #fdecea; border-color: #d93025; }
  .metric-match .metric-val { color: #d93025; }
  .metric-cite { background: #fef9e7; border-color: #f9a825; }
  .metric-cite .metric-val { color: #e65100; }
  .metric-self { background: #f3f4f6; border-color: #9ca3af; }
  .metric-self .metric-val { color: #4b5563; }
  .metric-ai-low { background: #ecfdf5; border-color: #34d399; }
  .metric-ai-low .metric-val { color: #047857; }
  .metric-ai-mid { background: #fff7ed; border-color: #fb923c; }
  .metric-ai-mid .metric-val { color: #c2410c; }
  .metric-ai-high { background: #f5e8ff; border-color: #a855f7; }
  .metric-ai-high .metric-val { color: #7c3aed; }
  .delta-box { display: inline-block; background: #ecfdf5; border: 1px solid #6ee7b7; padding: 7px 14px; border-radius: 6px; margin: 6px 8px 6px 0; font-size: 11px; }
  .delta-box b { color: #047857; font-size: 15px; }
  .delta-ai { background:#f5e8ff; border-color:#c4b5fd; }
  .delta-ai b { color:#7c3aed; }
  .legend { font-size: 9px; color: #555; background: #fafafa; border-left: 3px solid #0066cc; padding: 8px 10px; margin: 10px 0; }
  .modules { font-size: 9px; color:#555; background:#f7f9fc; border:1px solid #dde4ee; border-radius:4px; padding:8px 10px; }
  .modules b { color:#0066cc; }
  table { width: 100%; border-collapse: collapse; font-size: 9.5px; }
  th, td { text-align: left; padding: 5px 7px; border-bottom: 1px solid #e8eaed; vertical-align: top; }
  th { background: #f0f4f8; color: #444; font-weight: 600; }
  .src-num { color: #0066cc; font-weight: 700; width: 34px; white-space:nowrap; }
  .src-pct { text-align: right; font-weight: 700; width: 70px; white-space: nowrap; }
  .src-url { color:#888; font-size:8.5px; }
  .src-mod { color:#555; width:150px; }
  .frag { border: 1px solid #e0e0e0; border-radius: 4px; padding: 9px; margin-bottom: 7px; page-break-inside: avoid; }
  .frag-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 4px; }
  .badge { font-size: 9px; font-weight: 700; padding: 2px 7px; border-radius: 3px; }
  .badge-match { background: #fdecea; color: #c62828; }
  .badge-cite { background: #fff8e1; color: #e65100; }
  .badge-ai { background: #f3e8ff; color: #7c3aed; }
  .frag-pct { font-weight: 700; }
  .frag-src { font-size: 9px; color: #666; flex: 1; min-width: 120px; }
  .frag-status { font-size: 9px; font-weight: 700; padding: 2px 6px; border-radius: 3px; }
  .frag-status.ok { background: #d1fae5; color: #047857; }
  .frag-status.no { background: #f3f4f6; color: #6b7280; }
  .frag-reason { font-size: 10px; color: #555; margin-bottom: 4px; font-style: italic; }
  .frag-text { font-size: 10px; padding: 6px 8px; border-radius: 3px; white-space: pre-wrap; }
  .frag-before { background: #fff5f5; border-left: 3px solid #ef5350; }
  .frag-after { background: #f0fdf4; border-left: 3px solid #22c55e; margin-top: 4px; }
  .frag-arrow { font-size: 9px; color: #047857; font-weight: 600; margin: 3px 0; }
  /* AI module */
  .ai-block { border:1px solid #e3d5f5; border-radius:6px; padding:12px; margin:10px 0; page-break-inside: avoid; }
  .ai-summary { display:flex; align-items:center; gap:14px; padding:10px 12px; border-radius:6px; margin-bottom:10px; }
  .ai-summary.ai-low { background:#ecfdf5; border:1px solid #6ee7b7; }
  .ai-summary.ai-mid { background:#fff7ed; border:1px solid #fdba74; }
  .ai-summary.ai-high { background:#f5e8ff; border:1px solid #d8b4fe; }
  .ai-score { font-size:30px; font-weight:800; }
  .ai-low .ai-score { color:#047857; }
  .ai-mid .ai-score { color:#c2410c; }
  .ai-high .ai-score { color:#7c3aed; }
  .ai-label { font-size:11px; font-weight:700; color:#444; }
  .ai-verdict { font-size:12px; font-weight:700; margin-top:2px; }
  .ai-conf { font-size:9px; color:#666; margin-top:2px; }
  .sig-grid { display:grid; grid-template-columns:1fr 1fr; gap:8px 16px; margin-bottom:10px; }
  .sig { font-size:9px; }
  .sig-head { display:flex; justify-content:space-between; }
  .sig-name { font-weight:600; color:#333; }
  .sig-val { color:#666; }
  .sig-track { height:6px; background:#eee; border-radius:3px; margin:3px 0; overflow:hidden; }
  .sig-fill { height:100%; border-radius:3px; }
  .bar-low { background:#34d399; }
  .bar-mid { background:#fb923c; }
  .bar-high { background:#a855f7; }
  .sig-detail { color:#777; font-size:8.5px; }
  .ai-flagged-title { font-size:10px; font-weight:700; color:#7c3aed; margin:8px 0 5px; }
  .ai-sent { border-left:3px solid #c4b5fd; background:#faf5ff; padding:5px 8px; margin-bottom:5px; border-radius:0 3px 3px 0; }
  .ai-sent-score { font-weight:700; color:#7c3aed; font-size:10px; }
  .ai-sent-reason { font-size:9px; color:#666; margin-left:6px; font-style:italic; }
  .ai-sent-text { font-size:9.5px; color:#333; margin-top:2px; }
  .ai-clean { font-size:10px; color:#047857; }
  .marker-box { border:1px solid #dbeafe; background:#fbfdff; border-radius:6px; padding:10px 11px; margin:8px 0 12px; page-break-inside: avoid; }
  .marker-title { font-size:12px; font-weight:800; color:#1d4ed8; margin-bottom:5px; }
  .marker-result { border-left:3px solid #94a3b8; padding:5px 8px; background:#fff; margin-bottom:8px; font-size:10px; font-weight:700; }
  .marker-result.high { border-color:#7c3aed; color:#7c3aed; }
  .marker-result.medium { border-color:#f59e0b; color:#b45309; }
  .marker-result.low { border-color:#16a34a; color:#047857; }
  .cat-table th, .cat-table td { font-size:9px; }
  .cat-score { font-weight:800; text-align:right; color:#1d4ed8; width:52px; }
  .triggered-title { font-size:10px; font-weight:700; margin:8px 0 3px; color:#334155; }
  .triggered { margin:0; padding-left:16px; font-size:9px; color:#475569; }
  .triggered li { margin-bottom:3px; }
  /* heatmap */
  .heat-row { display:flex; align-items:center; gap:8px; margin-bottom:4px; font-size:9.5px; }
  .heat-name { width:230px; color:#444; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .heat-track { flex:1; height:10px; background:#eef2f7; border-radius:3px; overflow:hidden; }
  .heat-fill { height:100%; }
  .heat-pct { width:54px; text-align:right; font-weight:700; }
  .footer { margin-top: 22px; padding-top: 10px; border-top: 1px solid #ddd; font-size: 9px; color: #888; text-align: center; }
  .provider { font-size: 10px; color: #666; margin-top: 8px; }
</style></head>
<body><div class="page">
  <div class="ap-header">
    <div>
      <h1>Отчёт о проверке на заимствования и ИИ-генерацию</h1>
      <div class="sub">Расширенный отчёт · собственный анализ plagiat.neeklo.ru · OpenRouter</div>
    </div>
    <div class="ap-badge">Документ № ${esc(d.documentInfo.documentNumber ?? "—")}</div>
  </div>

  <div class="doc-title">${esc(d.fileName)}</div>
  <div class="doc-author">Автор: ${esc(d.author || "не указан")}</div>
  ${ringDashboard(d)}
  ${expertConclusion(d)}

  <h2>Информация о документе</h2>
  <div class="info-grid">
    <div><span>Номер документа:</span> ${esc(d.documentInfo.documentNumber ?? "—")}</div>
    <div><span>Дата проверки:</span> ${esc(d.createdAt)}</div>
    <div><span>Страниц:</span> ${d.pages}</div>
    <div><span>Символов в тексте:</span> ${d.documentInfo.charCount.toLocaleString("ru-RU")}</div>
    <div><span>Слов в тексте:</span> ${d.documentInfo.wordCount.toLocaleString("ru-RU")}</div>
    <div><span>Число предложений:</span> ${d.documentInfo.sentenceCount.toLocaleString("ru-RU")}</div>
    <div><span>Режим обработки:</span> ${esc(MODE_LABEL[d.mode] || d.mode)}</div>
    <div><span>Целевая уникальность:</span> ${d.targetUniqueness}%</div>
    <div><span>Проверено текста:</span> ${d.documentInfo.checkedPercent}%</div>
    <div><span>Проверка ИИ-генерации:</span> выполнена</div>
  </div>
  <h2>Статистика текста</h2>
  ${textStatistics(d)}

  <h2>Результаты проверки</h2>
  ${metricsRow("До обработки", d.before)}
  ${metricsRow("После обработки", d.after)}
  <div class="delta-box">
    Прирост оригинальности: <b>${deltaSign}${pct(d.delta.originality).replace("%", "")} п.п.</b>
    (было ${pct(d.before.originality)} → стало ${pct(d.after.originality)})
  </div>
  <div class="delta-box delta-ai">
    Снижение признаков ИИ: <b>${aiDeltaSign}${pct(d.delta.aiScore ?? 0).replace("%", "")} п.п.</b>
    (было ${pct(d.before.aiScore ?? 0)} → стало ${pct(d.after.aiScore ?? 0)})
  </div>

  <div class="legend">
    <b>Оригинальность</b> — доля текста, не найденного в источниках.
    <b>Совпадения</b> — фрагменты, сходные с внешними источниками (кроме цитат).
    <b>Цитирования</b> — корректно оформленные цитаты и библиография.
    <b>Самоцитирования</b> — совпадения с работами автора.
    <b>Подозрение на ИИ</b> — доля текста с признаками нейросетевой генерации (собственный модуль).
    Первые четыре показателя в сумме дают 100% проверенного текста; показатель ИИ оценивается независимо
    (сервис plagiat.neeklo.ru, OpenRouter + собственные эвристики).
  </div>

  <h2>Параметры проверки</h2>
  <div class="modules">
    <div>Проверка с учётом редактирования: <b>Да</b> · Учёт структуры: <b>Да</b> · Исключены: <b>Библиография, Таблицы</b></div>
    <div style="margin-top:6px"><b>Модули поиска:</b> ${esc((d.searchModules ?? []).join(", "))}</div>
  </div>

  <h2>Модуль определения ИИ — детальный анализ</h2>
  ${aiMarkersSummary(d.aiBefore)}
  ${aiSection(d.aiBefore, "До обработки")}
  ${
    d.aiAfter && (d.delta.aiScore ?? 0) !== 0
      ? aiSection(d.aiAfter, "После обработки")
      : ""
  }

  <h2>Источники совпадений</h2>
  ${sourcesTable(d.sourcesDetailed ?? [])}

  ${
    d.heatmap.length
      ? `<h2>Тепловая карта совпадений по разделам</h2>
         ${d.heatmap
           .map((h) => {
             const v = Math.min(100, h.matchPercent * 4);
             const color = h.matchPercent >= 8 ? "#d93025" : h.matchPercent >= 3 ? "#f9a825" : "#34d399";
             return `<div class="heat-row">
               <div class="heat-name">${esc(h.title)}</div>
               <div class="heat-track"><div class="heat-fill" style="width:${v}%;background:${color}"></div></div>
               <div class="heat-pct">${pct(h.matchPercent)}</div>
             </div>`;
           })
           .join("")}`
      : ""
  }

  <h2>Текстовые совпадения и результаты рерайта</h2>
  ${
    d.fragments.length
      ? d.fragments.slice(0, 25).map((f) => fragmentBlock(f)).join("")
      : `<div style="color:#888">Проблемных фрагментов не обнаружено</div>`
  }
  ${d.fragments.length > 25 ? `<div style="color:#888;font-size:10px">… и ещё ${d.fragments.length - 25} фрагментов</div>` : ""}

  <h2>Итоги обработки</h2>
  <table>
    <tbody>
      <tr><td>Текстовых блоков в документе</td><td style="text-align:right">${d.rewriteSummary.totalBlocks}</td></tr>
      <tr><td>Переработано блоков</td><td style="text-align:right">${d.rewriteSummary.changedBlocks}</td></tr>
      ${Object.entries(d.rewriteSummary.techniques)
        .map(([k, v]) => `<tr><td>${esc(TECHNIQUE_LABEL[k] || k)}</td><td style="text-align:right">${v}</td></tr>`)
        .join("")}
    </tbody>
  </table>

  <div class="provider">
    Проверка заимствований: ${esc(d.providerAntiplagiat)} · Определение ИИ: собственный эвристический модуль · Обработка текста: ${esc(processingProvider(d))}
  </div>
  <div class="footer">
    Отчёт сформирован автоматически · ${esc(d.createdAt)} · plagiat.neeklo.ru ·
    Система является вспомогательным инструментом; итоговое решение об оригинальности принимает проверяющий.
  </div>
</div></body></html>`;
}
