import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ExternalLink, Loader2 } from "lucide-react";
import { PageHeader, Spinner } from "../../components/common";
import { apiError, getV2Sources, type ScoredSourceItem } from "../../lib/generate-v2-api";

function scoreColor(score: number): string {
  if (score >= 70) return "text-emerald-300";
  if (score >= 50) return "text-brand-300";
  if (score >= 40) return "text-amber-300";
  return "text-ink-400";
}

export default function V2Sources() {
  const { id } = useParams<{ id: string }>();
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<"pending" | "discovering" | "ready" | "empty">("pending");
  const [items, setItems] = useState<ScoredSourceItem[]>([]);
  const [summary, setSummary] = useState<{
    ranked: number;
    avgScore: number;
    durationMs: number;
    qualityRatio?: number;
  } | null>(null);
  const [minSources, setMinSources] = useState(40);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!id) return;
    const data = await getV2Sources(id);
    setStatus(data.status);
    setItems(data.items);
    setMinSources(data.minSources);
    if (data.summary) {
      setSummary({
        ranked: data.summary.ranked,
        avgScore: data.summary.avgScore,
        durationMs: data.summary.durationMs,
        qualityRatio: (data.summary as { qualityRatio?: number }).qualityRatio,
      });
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    const tick = async () => {
      try {
        await load();
        if (!cancelled) setLoading(false);
      } catch (e) {
        if (!cancelled) {
          setError(apiError(e));
          setLoading(false);
        }
      }
    };
    tick();
    const interval = setInterval(() => {
      if (status === "discovering" || status === "pending") void tick();
    }, 2000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [id, load, status]);

  if (loading && !items.length) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-ink-400">
        <Spinner className="h-8 w-8" />
        <p className="text-sm">Поиск источников…</p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Источники"
        subtitle={`Найдено ${items.length} кандидатов (цель: ${minSources}+)`}
        action={
          id ? (
            <div className="flex gap-3 text-sm">
              <Link to={`/generate/v2/${id}/sources/verification`} className="text-brand-300 hover:underline">
                Верификация →
              </Link>
              <Link to={`/generate/v2/${id}/research`} className="text-ink-400 hover:underline">
                ← Research Card
              </Link>
            </div>
          ) : undefined
        }
      />

      {status === "discovering" && (
        <div className="card mb-4 flex items-center gap-2 p-4 text-sm text-ink-300">
          <Loader2 className="h-4 w-4 animate-spin" /> Multi-pass search выполняется…
        </div>
      )}

      {error && <div className="card mb-4 border-red-500/30 p-4 text-sm text-red-400">{error}</div>}

      {summary && (
        <div className="mb-6 grid gap-3 sm:grid-cols-4">
          <div className="card p-4">
            <div className="text-xs text-ink-400">После ранжирования</div>
            <div className="text-2xl font-bold">{summary.ranked}</div>
          </div>
          <div className="card p-4">
            <div className="text-xs text-ink-400">Средний score</div>
            <div className={`text-2xl font-bold ${scoreColor(summary.avgScore)}`}>{summary.avgScore}</div>
          </div>
          <div className="card p-4">
            <div className="text-xs text-ink-400">Время поиска</div>
            <div className="text-2xl font-bold">{(summary.durationMs / 1000).toFixed(1)}с</div>
          </div>
          <div className="card p-4">
            <div className="text-xs text-ink-400">Quality ratio (≥40)</div>
            <div className="text-2xl font-bold">
              {summary.qualityRatio != null ? `${Math.round(summary.qualityRatio * 100)}%` : "—"}
            </div>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {items.map((s) => (
          <div key={`${s.rank}-${s.url ?? s.title}`} className="card flex gap-4 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/5 text-sm font-bold text-ink-300">
              {s.rank}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="text-sm font-semibold text-ink-100">{s.title}</h3>
                <span className={`text-sm font-bold ${scoreColor(s.discoveryScore)}`}>{s.discoveryScore}</span>
              </div>
              <p className="mt-1 text-xs text-ink-400">
                {s.authors.join(", ") || "—"} · {s.year ?? "б.г."} · {s.provider}
                {s.passId ? ` · ${s.passId}` : ""}
              </p>
              {s.url && (
                <a
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-xs text-brand-300 hover:underline"
                >
                  <ExternalLink className="h-3 w-3" /> Открыть
                </a>
              )}
            </div>
          </div>
        ))}
        {!items.length && status === "ready" && (
          <div className="card p-6 text-sm text-ink-400">Источники не найдены.</div>
        )}
      </div>
    </div>
  );
}
