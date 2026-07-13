import { useCallback, useEffect, useState, type ComponentType } from "react";
import { Link } from "react-router-dom";
import { BarChart3, Loader2, Play, TrendingDown, TrendingUp } from "lucide-react";
import { PageHeader, Spinner } from "../../components/common";
import {
  apiError,
  getV2WriterQuality,
  getV2WriterQualityReport,
  runV2WriterQualityBenchmark,
  type WriterQualityOverview,
  type WriterQualityReport,
} from "../../lib/generate-v2-api";

export default function V2WriterQuality() {
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [overview, setOverview] = useState<WriterQualityOverview | null>(null);
  const [report, setReport] = useState<WriterQualityReport | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [o, r] = await Promise.all([getV2WriterQuality(), getV2WriterQualityReport()]);
    setOverview(o);
    setReport(r);
  }, []);

  useEffect(() => {
    load()
      .catch((e) => setError(apiError(e)))
      .finally(() => setLoading(false));
  }, [load]);

  const handleRun = async () => {
    setRunning(true);
    setError("");
    try {
      await runV2WriterQualityBenchmark();
      await load();
    } catch (e) {
      setError(apiError(e));
    } finally {
      setRunning(false);
    }
  };

  if (loading && !overview) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-ink-400">
        <Spinner className="h-8 w-8" />
        <p className="text-sm">Writer Quality Suite…</p>
      </div>
    );
  }

  const last = report?.lastBenchmark ?? overview?.lastRun;

  return (
    <div>
      <PageHeader
        title="Writer Benchmark & Quality"
        subtitle="Phase 3A.1 — Golden dataset, quality scoring, regression (no LLM reviewers)"
        action={
          <Link to="/generate/v2/writer-platform" className="text-sm text-brand-300 hover:underline">
            ← Writer Platform
          </Link>
        }
      />

      {error && <div className="card mb-4 border-red-500/30 p-4 text-sm text-red-400">{error}</div>}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button type="button" className="btn-primary inline-flex items-center gap-2 text-sm" disabled={running} onClick={() => void handleRun()}>
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          Run Benchmark (100 cases)
        </button>
        <span className="text-xs text-ink-500">Dataset: {overview?.datasetSize ?? 100} topics · 10 directions</span>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Overall Score" value={last?.avgOverall ?? report?.metrics.lastAvgOverall ?? "—"} suffix={typeof last?.avgOverall === "number" ? "" : ""} />
        <StatCard label="Passed" value={last ? `${last.casesPassed}/${last.casesTotal}` : "—"} />
        <StatCard label="Regression Runs" value={report?.metrics.totalRuns ?? 0} />
        <StatCard label="Prompt Regression" value={report?.promptRegressionOk ? "OK" : "DRIFT"} />
      </div>

      {last && (
        <div className="card mb-6 p-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink-200">
            <BarChart3 className="h-4 w-4" /> Quality by Direction (avg overall)
          </div>
          <div className="space-y-2">
            {aggregateByDirection(last.sections).map((row) => (
              <div key={row.direction} className="flex items-center gap-3 text-xs">
                <span className="w-32 truncate text-ink-400">{row.label}</span>
                <div className="h-2 flex-1 rounded bg-ink-900">
                  <div className="h-2 rounded bg-brand-500" style={{ width: `${row.avg}%` }} />
                </div>
                <span className="w-10 text-right text-ink-300">{row.avg.toFixed(0)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionList title="Best Sections" icon={TrendingUp} items={last?.bestSections ?? []} />
        <SectionList title="Worst Sections" icon={TrendingDown} items={last?.worstSections ?? []} />
      </div>

      {report?.regressionHistory?.length ? (
        <div className="card mt-6 p-4">
          <div className="mb-2 text-sm font-semibold text-ink-200">Regression History</div>
          <div className="max-h-48 overflow-y-auto text-xs text-ink-400">
            {[...report.regressionHistory].reverse().slice(0, 10).map((h) => (
              <div key={h.runId} className="border-b border-ink-900/50 py-1">
                {new Date(h.at).toLocaleString()} · avg {h.avgOverall} · pass {h.casesPassed}/{h.casesTotal}
                {h.deltaFromPrevious != null && (
                  <span className={h.deltaFromPrevious >= 0 ? " text-emerald-400" : " text-red-400"}>
                    {" "}
                    ({h.deltaFromPrevious >= 0 ? "+" : ""}
                    {h.deltaFromPrevious})
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function aggregateByDirection(
  sections: Array<{ direction: string; scores: { overall: number } }>
) {
  const map = new Map<string, { sum: number; n: number; label: string }>();
  for (const s of sections) {
    const cur = map.get(s.direction) ?? { sum: 0, n: 0, label: s.direction };
    cur.sum += s.scores.overall;
    cur.n += 1;
    map.set(s.direction, cur);
  }
  return [...map.entries()].map(([direction, v]) => ({
    direction,
    label: direction,
    avg: v.n ? v.sum / v.n : 0,
  }));
}

function SectionList({
  title,
  icon: Icon,
  items,
}: {
  title: string;
  icon: ComponentType<{ className?: string }>;
  items: Array<{ topic: string; scores: { overall: number }; wordCount: number }>;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink-200">
        <Icon className="h-4 w-4" /> {title}
      </div>
      <div className="space-y-2">
        {items.map((s, i) => (
          <div key={i} className="card p-3 text-xs">
            <div className="font-semibold text-ink-200">{s.topic.slice(0, 60)}</div>
            <div className="text-ink-500">
              Score {s.scores.overall} · {s.wordCount} words
            </div>
          </div>
        ))}
        {!items.length && <div className="card p-4 text-xs text-ink-500">Run benchmark first.</div>}
      </div>
    </div>
  );
}

function StatCard({ label, value, suffix = "" }: { label: string; value: string | number; suffix?: string }) {
  return (
    <div className="card p-4">
      <div className="text-xs text-ink-400">{label}</div>
      <div className="mt-1 text-2xl font-bold text-ink-100">
        {value}
        {suffix}
      </div>
    </div>
  );
}
