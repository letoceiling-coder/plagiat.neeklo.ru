import { useEffect, useState } from "react";
import { FileStack, CheckCircle2, AlertTriangle, Loader2, TrendingUp } from "lucide-react";
import { api } from "../lib/api";
import type { Stats } from "../lib/types";
import { PageHeader, Spinner } from "../components/common";
import { pct } from "../lib/format";

export default function StatsPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<Stats>("/stats")
      .then((r) => setStats(r.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading)
    return (
      <div className="flex justify-center py-20">
        <Spinner className="h-8 w-8 text-brand-400" />
      </div>
    );
  if (!stats) return null;

  const cards = [
    { label: "Всего работ", value: stats.total, icon: FileStack, color: "text-brand-300" },
    { label: "Обработано", value: stats.done, icon: CheckCircle2, color: "text-emerald-300" },
    { label: "В обработке", value: stats.processing, icon: Loader2, color: "text-amber-300" },
    { label: "Ошибки", value: stats.errored, icon: AlertTriangle, color: "text-red-300" },
  ];

  return (
    <div>
      <PageHeader title="Статистика" subtitle="Сводные показатели работы сервиса" />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="card p-5">
            <c.icon className={`mb-3 h-6 w-6 ${c.color}`} />
            <div className="text-3xl font-extrabold">{c.value}</div>
            <div className="text-sm text-ink-400">{c.label}</div>
          </div>
        ))}
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <div className="text-sm text-ink-400">Средняя уникальность ДО</div>
          <div className="mt-1 text-3xl font-extrabold text-brand-300">{pct(stats.avgBefore)}</div>
        </div>
        <div className="card p-5">
          <div className="text-sm text-ink-400">Средняя уникальность ПОСЛЕ</div>
          <div className="mt-1 text-3xl font-extrabold text-emerald-300">{pct(stats.avgAfter)}</div>
        </div>
        <div className="card flex flex-col justify-center p-5">
          <div className="flex items-center gap-2 text-sm text-ink-400">
            <TrendingUp className="h-4 w-4" /> Средний прирост
          </div>
          <div className="mt-1 text-3xl font-extrabold text-emerald-300">
            {stats.avgGain >= 0 ? "+" : ""}
            {pct(stats.avgGain)}
          </div>
        </div>
      </div>

      <div className="card p-5">
        <h2 className="mb-4 text-base font-bold">Топ операторов</h2>
        {stats.topOperators.length === 0 ? (
          <div className="text-sm text-ink-400">Пока нет данных</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5 text-left text-xs uppercase tracking-wide text-ink-400">
                <th className="px-3 py-2 font-semibold">#</th>
                <th className="px-3 py-2 font-semibold">Оператор</th>
                <th className="px-3 py-2 text-right font-semibold">Обработано</th>
                <th className="px-3 py-2 text-right font-semibold">Ср. уникальность после</th>
              </tr>
            </thead>
            <tbody>
              {stats.topOperators.map((o, i) => (
                <tr key={o.userId} className="border-b border-white/5 last:border-0">
                  <td className="px-3 py-2 text-ink-400">{i + 1}</td>
                  <td className="px-3 py-2 font-medium">{o.name}</td>
                  <td className="px-3 py-2 text-right">{o.count}</td>
                  <td className="px-3 py-2 text-right text-emerald-300">{pct(o.avgAfter)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
