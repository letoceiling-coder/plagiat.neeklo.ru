import { useCallback, useEffect, useState, type ComponentType } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Activity,
  Clock,
  GitBranch,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Square,
  Zap,
} from "lucide-react";
import { PageHeader, Spinner } from "../../components/common";
import {
  apiError,
  cancelV2Execution,
  getV2Execution,
  pauseV2Execution,
  resumeV2Execution,
  runV2Execution,
  type ExecutionApiData,
} from "../../lib/generate-v2-api";

const STATE_COLORS: Record<string, string> = {
  Running: "text-amber-400",
  Completed: "text-emerald-400",
  Merged: "text-emerald-300",
  Finished: "text-brand-300",
  Failed: "text-red-400",
  Cancelled: "text-ink-500",
  Ready: "text-sky-400",
  Queued: "text-ink-400",
};

export default function V2Execution() {
  const { id } = useParams<{ id: string }>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState<ExecutionApiData | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!id) return;
    const res = await getV2Execution(id);
    setData(res);
  }, [id]);

  useEffect(() => {
    if (!id) return;
    load()
      .catch((e) => setError(apiError(e)))
      .finally(() => setLoading(false));
  }, [id, load]);

  const act = async (fn: () => Promise<unknown>) => {
    if (!id) return;
    setBusy(true);
    setError("");
    try {
      await fn();
      await load();
    } catch (e) {
      setError(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-ink-400">
        <Spinner className="h-8 w-8" />
        <p className="text-sm">Execution Orchestrator…</p>
      </div>
    );
  }

  const progress = data?.progress;
  const metrics = data?.metrics;
  const status = data?.status ?? "idle";

  return (
    <div>
      <PageHeader
        title="Generation Execution"
        subtitle="Phase 2D — DAG orchestrator, stub workers, retry & merge queues (no LLM)"
        action={
          id ? (
            <div className="flex gap-3 text-sm">
              <Link to={`/generate/v2/${id}/generation`} className="text-brand-300 hover:underline">
                ← Generation Intelligence
              </Link>
              <Link to={`/generate/v2/${id}/writer-platform`} className="text-brand-300 hover:underline">
                Writer Platform →
              </Link>
            </div>
          ) : undefined
        }
      />

      {error && <div className="card mb-4 border-red-500/30 p-4 text-sm text-red-400">{error}</div>}

      <div className="mb-4 flex flex-wrap gap-2">
        <button type="button" className="btn-primary inline-flex items-center gap-2 text-sm" disabled={busy || status === "running"} onClick={() => void act(() => runV2Execution(id!))}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          Run
        </button>
        <button type="button" className="btn-secondary inline-flex items-center gap-2 text-sm" disabled={busy || status !== "running"} onClick={() => void act(() => pauseV2Execution(id!))}>
          <Pause className="h-4 w-4" /> Pause
        </button>
        <button type="button" className="btn-secondary inline-flex items-center gap-2 text-sm" disabled={busy || status !== "paused"} onClick={() => void act(() => resumeV2Execution(id!))}>
          <RotateCcw className="h-4 w-4" /> Resume
        </button>
        <button type="button" className="btn-secondary inline-flex items-center gap-2 text-sm" disabled={busy || status === "cancelled" || status === "finished"} onClick={() => void act(() => cancelV2Execution(id!))}>
          <Square className="h-4 w-4" /> Cancel
        </button>
        <span className="ml-2 self-center text-xs text-ink-400">
          Status: <span className="font-semibold text-ink-200">{status}</span>
        </span>
      </div>

      {progress && metrics && (
        <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard icon={Activity} label="Progress" value={progress.percentComplete} suffix="%" />
          <MetricCard icon={Zap} label="Completed" value={progress.tasksCompleted} suffix={` / ${progress.tasksTotal}`} />
          <MetricCard icon={Clock} label="ETA" value={Math.round(progress.etaMs / 1000)} suffix=" s" />
          <MetricCard icon={GitBranch} label="Critical Path" value={Math.round(progress.criticalPathMs / 1000)} suffix=" s" />
        </div>
      )}

      {metrics && (
        <div className="card mb-6 grid gap-2 p-4 text-xs text-ink-400 sm:grid-cols-3">
          <div>Running: {progress?.tasksRunning ?? 0}</div>
          <div>Queued: {progress?.tasksQueued ?? 0}</div>
          <div>Failed: {progress?.tasksFailed ?? 0}</div>
          <div>Retry count: {metrics.retryCount}</div>
          <div>Failure rate: {(metrics.failureRate * 100).toFixed(1)}%</div>
          <div>Parallel workers: {metrics.parallelism}</div>
          <div>Avg run: {metrics.avgRunTimeMs} ms</div>
          <div>Avg queue: {metrics.avgQueueTimeMs} ms</div>
          <div>Est. cost (2C): ${metrics.estimatedCostUsd.toFixed(2)}</div>
        </div>
      )}

      {data?.dag && (
        <div className="card mb-6 p-4">
          <div className="mb-2 text-sm font-semibold text-ink-200">Execution DAG</div>
          <div className="text-xs text-ink-400">
            Nodes: {data.dag.nodes.length} · Edges: {data.dag.edges.length} · Waves: {data.dag.parallelWaves}
          </div>
          <div className="mt-3 max-h-48 overflow-y-auto space-y-1 text-xs">
            {data.dag.nodes.map((n) => (
              <div key={n.id} className="flex justify-between gap-2 border-b border-ink-800/50 py-1">
                <span className="text-ink-300">{n.label}</span>
                <span className={STATE_COLORS[n.state] ?? "text-ink-500"}>{n.state}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <div className="mb-2 text-sm font-semibold text-ink-200">Task List</div>
          <div className="max-h-80 space-y-2 overflow-y-auto">
            {(data?.tasks ?? []).map((t) => (
              <div key={t.id} className="card p-3 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-ink-200">{t.label}</span>
                  <span className={STATE_COLORS[t.state] ?? "text-ink-500"}>{t.state}</span>
                </div>
                <div className="mt-1 text-ink-500">
                  {t.kind} · {t.targetModel} · retries {t.retryCount}/{t.maxRetries}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-2 text-sm font-semibold text-ink-200">Execution Log</div>
          <div className="card max-h-80 overflow-y-auto p-3 text-xs">
            {(data?.logs ?? []).slice().reverse().map((l) => (
              <div key={l.id} className="border-b border-ink-800/40 py-1 text-ink-400">
                <span className="text-ink-500">{new Date(l.at).toLocaleTimeString()}</span>{" "}
                <span className="text-brand-300">{l.action}</span> {l.message}
              </div>
            ))}
            {!data?.logs?.length && <div className="text-ink-500">No logs yet. Run execution.</div>}
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  suffix = "",
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: number;
  suffix?: string;
}) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 text-xs text-ink-400">
        <Icon className="h-3 w-3" /> {label}
      </div>
      <div className="mt-1 text-2xl font-bold text-ink-100">
        {value}
        {suffix}
      </div>
    </div>
  );
}
