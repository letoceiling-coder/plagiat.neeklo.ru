import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import clsx from "clsx";
import {
  ArrowLeft,
  Download,
  FileSearch,
  ArrowRight,
  ChevronDown,
} from "lucide-react";
import { api } from "../lib/api";
import type { FragmentType, OrderDetail } from "../lib/types";
import { downloadArtifact } from "../lib/download";
import {
  PageHeader,
  ScoreCard,
  DeltaCard,
  Spinner,
  StatusBadge,
} from "../components/common";
import { formatDate, MODE_LABEL, pct } from "../lib/format";

const TYPE_LABEL: Record<FragmentType, string> = {
  match: "Совпадение",
  citation: "Цитирование",
  ai: "AI-маркер",
};
const TYPE_STYLE: Record<FragmentType, string> = {
  match: "bg-red-500/15 text-red-300",
  citation: "bg-amber-500/15 text-amber-300",
  ai: "bg-violet-500/15 text-violet-300",
};
const TECHNIQUE_LABEL: Record<string, string> = {
  synonymize: "Синонимизация",
  restructure: "Перестройка структуры",
  humanize: "Гуманизация",
  mixed: "Комплексная обработка",
};

export default function OrderReport() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FragmentType | "all">("all");
  const [open, setOpen] = useState<Record<number, boolean>>({});

  useEffect(() => {
    if (!id) return;
    api
      .get<{ order: OrderDetail }>(`/orders/${id}`)
      .then((r) => setOrder(r.data.order))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading)
    return (
      <div className="flex justify-center py-20">
        <Spinner className="h-8 w-8 text-brand-400" />
      </div>
    );
  if (!order) return <div className="text-ink-400">Заказ не найден</div>;

  const rd = order.reportData;
  const fragments = rd?.fragments ?? [];
  const filtered = filter === "all" ? fragments : fragments.filter((f) => f.type === filter);
  const counts = {
    all: fragments.length,
    match: fragments.filter((f) => f.type === "match").length,
    citation: fragments.filter((f) => f.type === "citation").length,
    ai: fragments.filter((f) => f.type === "ai").length,
  };

  return (
    <div>
      <Link to="/orders" className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-400 hover:text-ink-100">
        <ArrowLeft className="h-4 w-4" /> К журналу
      </Link>
      <PageHeader
        title={order.fileName}
        subtitle={`${formatDate(order.createdAt)} · ${MODE_LABEL[order.mode]} · ${
          order.pages
        } стр. · автор: ${order.author || "—"}`}
        action={<StatusBadge status={order.status} />}
      />

      {order.status === "error" && (
        <div className="card mb-6 bg-red-500/5 p-5 text-sm text-red-300">
          Ошибка обработки: {order.errorText}
        </div>
      )}

      {!rd && order.status !== "error" && (
        <div className="card p-8 text-center text-ink-400">
          <Spinner className="mx-auto mb-3 h-6 w-6 text-brand-400" />
          Отчёт ещё формируется…
        </div>
      )}

      {rd && (
        <div className="space-y-7">
          {/* Сводка */}
          <section>
            <div className="flex flex-col gap-4 sm:flex-row">
              <ScoreCard title="ДО обработки" accent="before" scores={rd.before} />
              <div className="hidden items-center sm:flex">
                <ArrowRight className="h-6 w-6 text-ink-500" />
              </div>
              <ScoreCard title="ПОСЛЕ обработки" accent="after" scores={rd.after} />
              <DeltaCard before={rd.before.originality} after={rd.after.originality} />
            </div>
          </section>

          {/* Кнопки скачивания */}
          <div className="card flex flex-wrap items-center gap-3 p-4">
            {order.resultUrl && (
              <button className="btn-primary" onClick={() => downloadArtifact(order.id, "result")}>
                <Download className="h-4 w-4" /> Скачать .docx
              </button>
            )}
            {order.reportDetailedUrl && (
              <button className="btn-ghost" onClick={() => downloadArtifact(order.id, "report-detailed")}>
                <FileSearch className="h-4 w-4" /> Подробный отчёт (PDF)
              </button>
            )}
            {order.reportBeforeUrl && (
              <button className="btn-ghost" onClick={() => downloadArtifact(order.id, "report-before")}>
                <Download className="h-4 w-4" /> Отчёт АП «до»
              </button>
            )}
            {order.reportAfterUrl && (
              <button className="btn-ghost" onClick={() => downloadArtifact(order.id, "report-after")}>
                <Download className="h-4 w-4" /> Отчёт АП «после»
              </button>
            )}
          </div>

          {/* Источники */}
          <section className="card p-5">
            <h2 className="mb-4 text-lg font-bold">Источники совпадений (до обработки)</h2>
            {rd.before.sources.length === 0 ? (
              <div className="text-sm text-ink-400">Источники не обнаружены</div>
            ) : (
              <div className="space-y-2">
                {rd.before.sources.map((s, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="w-8 text-sm text-ink-500">{i + 1}.</div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm">{s.name}</div>
                      {s.url && <div className="truncate text-xs text-ink-500">{s.url}</div>}
                    </div>
                    <div className="w-16 text-right text-sm font-semibold text-red-300">
                      {pct(s.percent)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Тепловая карта */}
          <section className="card p-5">
            <h2 className="mb-4 text-lg font-bold">Тепловая карта по разделам</h2>
            {rd.heatmap.length === 0 ? (
              <div className="text-sm text-ink-400">Недостаточно данных</div>
            ) : (
              <div className="space-y-2.5">
                {rd.heatmap.map((h, i) => {
                  const color =
                    h.matchPercent > 15
                      ? "bg-red-500"
                      : h.matchPercent > 7
                      ? "bg-amber-500"
                      : "bg-emerald-500";
                  return (
                    <div key={i} className="flex items-center gap-3">
                      <div className="w-56 truncate text-sm text-ink-300">{h.title}</div>
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/5">
                        <div
                          className={clsx("h-full rounded-full", color)}
                          style={{ width: `${Math.min(100, Math.max(3, h.matchPercent * 4))}%` }}
                        />
                      </div>
                      <div className="w-16 text-right text-sm font-semibold">{pct(h.matchPercent)}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Пофрагментный разбор */}
          <section>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold">Пофрагментный разбор причин</h2>
              <div className="flex flex-wrap gap-2">
                {(["all", "match", "citation", "ai"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setFilter(t)}
                    className={clsx(
                      "chip transition",
                      filter === t ? "bg-brand-600 text-white" : "bg-white/5 text-ink-300 hover:bg-white/10"
                    )}
                  >
                    {t === "all" ? "Все" : TYPE_LABEL[t]} · {counts[t]}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {filtered.length === 0 && (
                <div className="card p-6 text-center text-sm text-ink-400">
                  Фрагментов выбранного типа нет
                </div>
              )}
              {filtered.map((f, i) => {
                const isOpen = open[i] ?? false;
                return (
                  <div key={i} className="card overflow-hidden p-0">
                    <button
                      onClick={() => setOpen((o) => ({ ...o, [i]: !isOpen }))}
                      className="flex w-full items-center gap-3 px-5 py-3.5 text-left"
                    >
                      <span className={clsx("chip", TYPE_STYLE[f.type])}>{TYPE_LABEL[f.type]}</span>
                      <span className="text-sm font-semibold text-ink-200">{pct(f.percent)}</span>
                      {f.sourceName && (
                        <span className="truncate text-xs text-ink-500">{f.sourceName}</span>
                      )}
                      <span
                        className={clsx(
                          "chip ml-auto",
                          f.resolved ? "bg-emerald-500/15 text-emerald-300" : "bg-white/5 text-ink-400"
                        )}
                      >
                        {f.resolved ? "Переработано" : "Без изменений"}
                      </span>
                      <ChevronDown
                        className={clsx("h-4 w-4 text-ink-400 transition", isOpen && "rotate-180")}
                      />
                    </button>
                    {isOpen && (
                      <div className="space-y-3 border-t border-white/5 px-5 py-4">
                        <div className="rounded-lg bg-white/[0.03] px-3 py-2 text-sm text-ink-300">
                          <b className="text-ink-200">Причина:</b> {f.reason}
                        </div>
                        <div>
                          <div className="mb-1 text-xs font-semibold uppercase text-ink-500">
                            Исходный фрагмент
                          </div>
                          <div className="rounded-lg border border-red-500/20 bg-red-500/[0.06] px-3 py-2 text-sm text-ink-200">
                            {f.text}
                          </div>
                        </div>
                        {f.resolved && f.afterText && (
                          <div>
                            <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase text-emerald-400">
                              После рерайта
                              {f.technique && (
                                <span className="chip bg-emerald-500/15 text-emerald-300">
                                  {TECHNIQUE_LABEL[f.technique] || f.technique}
                                </span>
                              )}
                            </div>
                            <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.06] px-3 py-2 text-sm text-ink-200">
                              {f.afterText}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Итоги рерайта */}
          <section className="card p-5">
            <h2 className="mb-4 text-lg font-bold">Итоги рерайта</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label="Всего блоков" value={rd.rewriteSummary.totalBlocks} />
              <Stat label="Переработано" value={rd.rewriteSummary.changedBlocks} />
              <Stat
                label="Прирост оригинальности"
                value={`${rd.delta.originality >= 0 ? "+" : ""}${pct(rd.delta.originality)}`}
                accent
              />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string | number; accent?: boolean }) {
  return (
    <div className="rounded-xl border border-white/5 bg-ink-950/40 p-4">
      <div className="text-xs uppercase tracking-wide text-ink-400">{label}</div>
      <div className={clsx("mt-1 text-2xl font-extrabold", accent ? "text-emerald-300" : "text-ink-100")}>
        {value}
      </div>
    </div>
  );
}
