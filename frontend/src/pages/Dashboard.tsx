import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  UploadCloud,
  FileText,
  Wand2,
  Sparkles,
  Layers,
  Download,
  FileSearch,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
} from "lucide-react";
import clsx from "clsx";
import { motion } from "framer-motion";
import { api, apiError, getToken } from "../lib/api";
import type { OrderDetail, OrderStatus, ProcessMode } from "../lib/types";
import { downloadArtifact } from "../lib/download";
import { PageHeader, ScoreCard, DeltaCard, Spinner } from "../components/common";
import { MODE_LABEL } from "../lib/format";

const MODES: { id: ProcessMode; title: string; desc: string; icon: typeof Wand2 }[] = [
  { id: "uniqueness", title: "Повышение уникальности", desc: "Перефразирование, синонимы, перестройка структуры", icon: Wand2 },
  { id: "deai", title: "Удаление AI-контента", desc: "Гуманизация: живые конструкции, разбивка предложений", icon: Sparkles },
  { id: "full", title: "Комплексный", desc: "Оба режима последовательно + повторная проверка", icon: Layers },
  { id: "check_only", title: "Только проверка", desc: "Проверка и PDF-отчёт без изменения текста", icon: FileSearch },
];

const STEPS: { key: string; label: string; statuses: OrderStatus[] }[] = [
  { key: "upload", label: "Загрузка", statuses: ["queued"] },
  { key: "before", label: "Проверка АП (до)", statuses: ["checking_before"] },
  { key: "rewrite", label: "Рерайт", statuses: ["rewriting"] },
  { key: "after", label: "Проверка АП (после)", statuses: ["checking_after"] },
  { key: "report", label: "Отчёт", statuses: ["generating_report"] },
];

const ORDER: OrderStatus[] = [
  "queued",
  "checking_before",
  "rewriting",
  "checking_after",
  "generating_report",
  "done",
];

export default function Dashboard() {
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<ProcessMode>("check_only");
  const [dragOver, setDragOver] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [orderId, setOrderId] = useState<string | null>(null);
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<number | null>(null);
  const sse = useRef<EventSource | null>(null);

  const stopPolling = () => {
    if (timer.current) {
      clearInterval(timer.current);
      timer.current = null;
    }
    if (sse.current) {
      sse.current.close();
      sse.current = null;
    }
  };

  // Подтягивает полный заказ (со всеми полями отчёта) после завершения.
  const fetchFull = useCallback(async (id: string) => {
    try {
      const r = await api.get<{ order: OrderDetail }>(`/orders/${id}`);
      setOrder(r.data.order);
    } catch {
      /* ignore */
    }
  }, []);

  // Поллинг как запасной вариант, если SSE недоступен.
  const poll = useCallback((id: string) => {
    timer.current = window.setInterval(async () => {
      try {
        const r = await api.get<{ order: OrderDetail }>(`/orders/${id}`);
        setOrder(r.data.order);
        if (r.data.order.status === "done" || r.data.order.status === "error")
          stopPolling();
      } catch {
        /* keep polling */
      }
    }, 2000);
  }, []);

  // Реал-тайм прогресс через SSE; при ошибке откат на поллинг.
  const subscribe = useCallback(
    (id: string) => {
      stopPolling();
      const token = getToken() ?? "";
      const es = new EventSource(`/api/orders/${id}/events?token=${encodeURIComponent(token)}`);
      sse.current = es;
      es.onmessage = (ev) => {
        try {
          const data = JSON.parse(ev.data) as Partial<OrderDetail> & { error?: string };
          if (data.error) return;
          setOrder((prev) => ({ ...(prev as OrderDetail), ...(data as OrderDetail) }));
          if (data.status === "done" || data.status === "error") {
            es.close();
            sse.current = null;
            void fetchFull(id);
          }
        } catch {
          /* ignore malformed */
        }
      };
      es.onerror = () => {
        es.close();
        sse.current = null;
        if (!timer.current) poll(id);
      };
    },
    [fetchFull, poll]
  );

  useEffect(() => () => stopPolling(), []);

  function onPick(f: File | undefined) {
    if (!f) return;
    const ok = /\.(docx|pdf|doc)$/i.test(f.name);
    if (!ok) {
      setError("Поддерживаются только .docx, .pdf, .doc");
      return;
    }
    if (f.size > 50 * 1024 * 1024) {
      setError("Максимальный размер файла — 50 МБ");
      return;
    }
    setError("");
    setFile(f);
  }

  async function submit() {
    if (!file) return;
    setSubmitting(true);
    setError("");
    setOrder(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("mode", mode);
      const r = await api.post<{ id: string }>("/orders", fd);
      setOrderId(r.data.id);
      subscribe(r.data.id);
    } catch (e) {
      setError(apiError(e));
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    stopPolling();
    setFile(null);
    setOrder(null);
    setOrderId(null);
    setError("");
  }

  const status = order?.status;
  const activeIdx = status ? ORDER.indexOf(status) : -1;
  const processing = orderId && status && status !== "done" && status !== "error";
  const checkOnly = mode === "check_only";
  const visibleSteps = checkOnly
    ? STEPS.filter((s) => s.key === "upload" || s.key === "before" || s.key === "report")
    : STEPS;

  return (
    <div>
      <PageHeader
        title="Проверка работы"
        subtitle="Загрузите документ — plagiat.neeklo.ru проверит оригинальность, признаки ИИ и сформирует подробный отчёт"
      />

      {!orderId && (
        <div className="animate-fade-in space-y-6">
          {/* Drag & drop */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              onPick(e.dataTransfer.files?.[0]);
            }}
            onClick={() => inputRef.current?.click()}
            className={clsx(
              "card flex cursor-pointer flex-col items-center justify-center px-6 py-14 text-center transition-colors",
              dragOver
                ? "border-brand-500 bg-brand-600/10 ring-2 ring-brand-500/30"
                : "hover:border-white/15"
            )}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".docx,.pdf,.doc"
              className="hidden"
              onChange={(e) => onPick(e.target.files?.[0] ?? undefined)}
            />
            <motion.div
              className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-600/20"
              animate={
                dragOver
                  ? { scale: 1.12, y: -4 }
                  : { scale: [1, 1.06, 1], y: 0 }
              }
              transition={
                dragOver
                  ? { type: "spring", stiffness: 300, damping: 15 }
                  : { duration: 2.4, repeat: Infinity, ease: "easeInOut" }
              }
            >
              {file ? (
                <FileText className="h-8 w-8 text-brand-300" />
              ) : (
                <UploadCloud className="h-8 w-8 text-brand-300" />
              )}
            </motion.div>
            {file ? (
              <>
                <div className="text-lg font-bold">{file.name}</div>
                <div className="mt-1 text-sm text-ink-400">
                  {(file.size / (1024 * 1024)).toFixed(2)} МБ · нажмите, чтобы заменить
                </div>
              </>
            ) : (
              <>
                <div className="text-lg font-bold">Перетащите файл сюда</div>
                <div className="mt-1 text-sm text-ink-400">
                  или нажмите для выбора · .docx, .pdf, .doc · до 50 МБ
                </div>
              </>
            )}
          </div>

          {/* Режимы */}
          <div>
            <div className="mb-3 text-sm font-semibold text-ink-300">Режим обработки</div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {MODES.map((m) => (
                <motion.button
                  key={m.id}
                  onClick={() => setMode(m.id)}
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.98 }}
                  transition={{ type: "spring", stiffness: 300, damping: 20 }}
                  className={clsx(
                    "card p-4 text-left transition-colors",
                    mode === m.id
                      ? "border-brand-500 ring-2 ring-brand-500/30"
                      : "hover:border-white/15"
                  )}
                >
                  <m.icon
                    className={clsx(
                      "mb-2 h-5 w-5 transition-colors",
                      mode === m.id ? "text-brand-300" : "text-ink-400"
                    )}
                  />
                  <div className="text-sm font-bold">{m.title}</div>
                  <div className="mt-1 text-xs text-ink-400">{m.desc}</div>
                </motion.button>
              ))}
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
              <AlertCircle className="h-4 w-4" /> {error}
            </div>
          )}

          <motion.button
            className="btn-primary px-6 py-3 text-base"
            disabled={!file || submitting}
            onClick={submit}
            whileHover={{ scale: file && !submitting ? 1.02 : 1 }}
            whileTap={{ scale: 0.98 }}
          >
            {submitting ? <Spinner className="h-5 w-5" /> : <Wand2 className="h-5 w-5" />}
            Запустить обработку
          </motion.button>
        </div>
      )}

      {/* Прогресс / результат */}
      {orderId && (
        <div className="animate-fade-in space-y-6">
          <div className="card p-6">
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <FileText className="h-5 w-5 text-brand-300" />
                <span className="font-semibold">{order?.fileName ?? file?.name}</span>
              </div>
              <span className="chip bg-white/5 text-ink-300">{MODE_LABEL[mode]}</span>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-1">
              {visibleSteps.map((s, i) => {
                const stepIdx = ORDER.indexOf(s.statuses[0]);
                const doneStep = activeIdx > stepIdx || status === "done";
                const active = s.statuses.includes(status as OrderStatus);
                return (
                  <div key={s.key} className="flex flex-1 items-center gap-2">
                    <div className="flex items-center gap-2">
                      <div
                        className={clsx(
                          "flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition",
                          doneStep
                            ? "bg-emerald-500/20 text-emerald-300"
                            : active
                            ? "bg-brand-600 text-white"
                            : "bg-white/5 text-ink-500"
                        )}
                      >
                        {doneStep ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
                      </div>
                      <span
                        className={clsx(
                          "text-xs font-medium",
                          active ? "text-ink-100" : "text-ink-400"
                        )}
                      >
                        {s.label}
                      </span>
                    </div>
                    {i < visibleSteps.length - 1 && (
                      <div className="hidden h-px flex-1 bg-white/10 sm:block" />
                    )}
                  </div>
                );
              })}
            </div>

            {processing && (
              <div className="mt-5">
                <div className="relative h-2 overflow-hidden rounded-full bg-white/5">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ backgroundImage: "linear-gradient(90deg,#3563ff,#6d39ff)" }}
                    animate={{ width: `${order?.progress ?? 5}%` }}
                    transition={{ duration: 0.6, ease: "easeOut" }}
                  />
                  <motion.div
                    aria-hidden
                    className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent"
                    animate={{ x: ["-120%", "320%"] }}
                    transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }}
                  />
                </div>
                <div className="mt-2 flex items-center gap-2 text-sm text-ink-400">
                  <Spinner className="h-4 w-4 text-brand-400" />
                  Идёт обработка… {order?.progress ?? 0}%
                </div>
              </div>
            )}

            {status === "error" && (
              <div className="mt-5 flex items-center gap-2 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">
                <AlertCircle className="h-4 w-4" /> Ошибка: {order?.errorText}
              </div>
            )}
          </div>

          {/* Результаты до/после */}
          {status === "done" && order && (
            <>
              {checkOnly ? (
                <ScoreCard
                  title="Результат проверки"
                  accent="before"
                  scores={{
                    originality: order.scoreBefore ?? 0,
                    matches: order.matchBefore ?? 0,
                    citations: order.citationBefore ?? 0,
                  }}
                />
              ) : (
                <div className="flex flex-col gap-4 sm:flex-row">
                  <ScoreCard
                    title="ДО обработки"
                    accent="before"
                    scores={{
                      originality: order.scoreBefore ?? 0,
                      matches: order.matchBefore ?? 0,
                      citations: order.citationBefore ?? 0,
                    }}
                  />
                  <div className="hidden items-center sm:flex">
                    <ArrowRight className="h-6 w-6 text-ink-500" />
                  </div>
                  <ScoreCard
                    title="ПОСЛЕ обработки"
                    accent="after"
                    scores={{
                      originality: order.scoreAfter ?? 0,
                      matches: order.matchAfter ?? 0,
                      citations: order.citationAfter ?? 0,
                    }}
                  />
                  <DeltaCard before={order.scoreBefore ?? 0} after={order.scoreAfter ?? 0} />
                </div>
              )}

              <div className="card flex flex-wrap items-center gap-3 p-5">
                {!checkOnly && (
                  <button className="btn-primary" onClick={() => downloadArtifact(order.id, "result")}>
                    <Download className="h-4 w-4" /> Скачать .docx
                  </button>
                )}
                {order.reportDetailedUrl && (
                  <button
                    className="btn-ghost"
                    onClick={() => downloadArtifact(order.id, "report-detailed")}
                  >
                    <FileSearch className="h-4 w-4" /> Подробный отчёт (PDF)
                  </button>
                )}
                {order.reportBeforeUrl && (
                  <button
                    className="btn-ghost"
                    onClick={() => downloadArtifact(order.id, "report-before")}
                  >
                    <Download className="h-4 w-4" /> Отчёт АП «до»
                  </button>
                )}
                {order.reportAfterUrl && (
                  <button
                    className="btn-ghost"
                    onClick={() => downloadArtifact(order.id, "report-after")}
                  >
                    <Download className="h-4 w-4" /> Отчёт АП «после»
                  </button>
                )}
                <Link to={`/orders/${order.id}`} className="btn-ghost ml-auto">
                  <FileSearch className="h-4 w-4" /> Открыть разбор
                </Link>
              </div>
            </>
          )}

          <button className="btn-ghost" onClick={reset}>
            Обработать ещё один документ
          </button>
        </div>
      )}
    </div>
  );
}
