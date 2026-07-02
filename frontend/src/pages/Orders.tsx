import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { Download, FileSearch, RefreshCw, Search } from "lucide-react";
import { api } from "../lib/api";
import type { OrderListItem, OrderStatus } from "../lib/types";
import { downloadArtifact } from "../lib/download";
import { PageHeader, StatusBadge, Spinner } from "../components/common";
import { formatDate, MODE_LABEL, pct, STATUS_LABEL } from "../lib/format";

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "Все статусы" },
  ...(Object.keys(STATUS_LABEL) as OrderStatus[]).map((s) => ({
    value: s,
    label: STATUS_LABEL[s],
  })),
];

export default function Orders() {
  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      if (q) params.set("q", q);
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const r = await api.get<{ orders: OrderListItem[] }>(`/orders?${params}`);
      setOrders(r.data.orders);
    } finally {
      setLoading(false);
    }
  }, [status, q, from, to]);

  useEffect(() => {
    load();
  }, [load]);

  // Автообновление, если есть активные заказы.
  useEffect(() => {
    const hasActive = orders.some(
      (o) => o.status !== "done" && o.status !== "error"
    );
    if (!hasActive) return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [orders, load]);

  return (
    <div>
      <PageHeader
        title="Журнал заказов"
        subtitle="История загруженных работ, статусы и результаты обработки"
        action={
          <button className="btn-ghost" onClick={load}>
            <RefreshCw className="h-4 w-4" /> Обновить
          </button>
        }
      />

      <div className="card mb-5 flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-[200px] flex-1">
          <label className="label">Поиск по имени файла</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
            <input
              className="input pl-9"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Название работы…"
            />
          </div>
        </div>
        <div>
          <label className="label">Статус</label>
          <select
            className="input"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">С даты</label>
          <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <label className="label">По дату</label>
          <input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5 text-left text-xs uppercase tracking-wide text-ink-400">
                <th className="px-4 py-3 font-semibold">Дата</th>
                <th className="px-4 py-3 font-semibold">Файл</th>
                <th className="px-4 py-3 font-semibold">Оператор</th>
                <th className="px-4 py-3 font-semibold">Режим</th>
                <th className="px-4 py-3 font-semibold">Статус</th>
                <th className="px-4 py-3 text-right font-semibold">% до</th>
                <th className="px-4 py-3 text-right font-semibold">% после</th>
                <th className="px-4 py-3 text-right font-semibold">Действия</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-ink-400">
                    <Spinner className="mx-auto h-6 w-6 text-brand-400" />
                  </td>
                </tr>
              )}
              {!loading && orders.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-ink-400">
                    Заказов не найдено
                  </td>
                </tr>
              )}
              {!loading &&
                orders.map((o) => (
                  <tr
                    key={o.id}
                    className="border-b border-white/5 last:border-0 hover:bg-white/[0.02]"
                  >
                    <td className="whitespace-nowrap px-4 py-3 text-ink-300">
                      {formatDate(o.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <Link to={`/orders/${o.id}`} className="font-medium hover:text-brand-300">
                        {o.fileName}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-ink-300">{o.operator}</td>
                    <td className="px-4 py-3 text-ink-300">{MODE_LABEL[o.mode]}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={o.status} />
                    </td>
                    <td className="px-4 py-3 text-right text-ink-300">{pct(o.scoreBefore)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-300">
                      {pct(o.scoreAfter)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {o.hasResult && (
                          <button
                            title="Скачать .docx"
                            className="rounded-lg p-1.5 text-ink-400 hover:bg-white/5 hover:text-brand-300"
                            onClick={() => downloadArtifact(o.id, "result")}
                          >
                            <Download className="h-4 w-4" />
                          </button>
                        )}
                        {o.hasReportDetailed && (
                          <button
                            title="Подробный отчёт PDF"
                            className="rounded-lg p-1.5 text-ink-400 hover:bg-white/5 hover:text-brand-300"
                            onClick={() => downloadArtifact(o.id, "report-detailed")}
                          >
                            <FileSearch className="h-4 w-4" />
                          </button>
                        )}
                        <Link
                          to={`/orders/${o.id}`}
                          title="Открыть"
                          className="rounded-lg p-1.5 text-ink-400 hover:bg-white/5 hover:text-brand-300"
                        >
                          <Search className="h-4 w-4" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
