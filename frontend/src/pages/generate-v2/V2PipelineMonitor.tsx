import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Activity, Clock, DollarSign, Download, Loader2 } from "lucide-react";
import { PageHeader, Spinner } from "../../components/common";
import {
  apiError,
  getV2PipelineDocument,
  getV2PipelineProgress,
  type PipelineProgressData,
} from "../../lib/generate-v2-api";

const STATUS_COLORS: Record<string, string> = {
  completed: "text-emerald-400",
  running: "text-amber-400",
  failed: "text-red-400",
  pending: "text-ink-500",
  skipped: "text-ink-600",
};

export default function V2PipelineMonitor() {
  const { id } = useParams<{ id: string }>();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<PipelineProgressData | null>(null);
  const [docUrl, setDocUrl] = useState<string | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!id) return;
    const [progress, doc] = await Promise.all([
      getV2PipelineProgress(id),
      getV2PipelineDocument(id).catch(() => null),
    ]);
    setData(progress);
    setDocUrl(doc?.downloadUrl ?? null);
  }, [id]);

  useEffect(() => {
    if (!id) return;
    load()
      .catch((e) => setError(apiError(e)))
      .finally(() => setLoading(false));
    const timer = setInterval(() => {
      load().catch(() => undefined);
    }, 2500);
    return () => clearInterval(timer);
  }, [id, load]);

  if (loading && !data) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-ink-400">
        <Spinner className="h-8 w-8" />
        <p className="text-sm">Pipeline Monitor…</p>
      </div>
    );
  }

  const pipeline = data?.pipeline;
  const metrics = pipeline?.metrics;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <PageHeader
        title="Pipeline Monitor"
        subtitle={pipeline?.topic ?? "End-to-End Generation (Phase 4A)"}
        actions={
          docUrl ? (
            <a
              href={docUrl}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm text-white hover:bg-brand-500"
            >
              <Download className="h-4 w-4" />
              DOCX
            </a>
          ) : null
        }
      />

      {error && <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</div>}

      <div className="grid gap-4 sm:grid-cols-4">
        <MetricCard icon={Activity} label="Status" value={pipeline?.status ?? "—"} />
        <MetricCard icon={Clock} label="Elapsed" value={`${Math.round((metrics?.totalElapsedMs ?? 0) / 1000)}s`} />
        <MetricCard icon={DollarSign} label="Cost" value={`$${(metrics?.totalCostUsd ?? 0).toFixed(3)}`} />
        <MetricCard icon={Loader2} label="Progress" value={`${pipeline?.overallProgress ?? 0}%`} />
      </div>

      <div className="rounded-xl border border-ink-800 bg-ink-900/50 p-4">
        <h3 className="mb-3 text-sm font-medium text-ink-200">Stages</h3>
        <div className="space-y-2">
          {pipeline?.stages.map((stage) => (
            <div
              key={stage.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink-800/80 px-3 py-2 text-sm"
            >
              <div>
                <span className="font-medium text-ink-100">{stage.label}</span>
                <span className={`ml-2 ${STATUS_COLORS[stage.status] ?? "text-ink-400"}`}>{stage.status}</span>
              </div>
              <div className="flex gap-4 text-xs text-ink-500">
                <span>{stage.elapsedMs} ms</span>
                <span>${stage.costUsd.toFixed(4)}</span>
                {stage.error && <span className="text-red-400">{stage.error}</span>}
              </div>
            </div>
          ))}
        </div>
      </div>

      {pipeline?.error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{pipeline.error}</div>
      )}

      <div className="flex gap-3 text-sm">
        <Link to={`/generate/v2/${id}/result`} className="text-brand-400 hover:underline">
          Result
        </Link>
        <Link to={`/generate/v2/${id}/writer`} className="text-brand-400 hover:underline">
          Writer
        </Link>
      </div>
    </div>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Activity;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-ink-800 bg-ink-900/50 p-4">
      <div className="mb-1 flex items-center gap-2 text-xs text-ink-500">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <div className="text-lg font-semibold text-ink-100">{value}</div>
    </div>
  );
}
