import { useCallback, useEffect, useState, type ComponentType } from "react";
import { Link, useParams } from "react-router-dom";
import { Clock, Cpu, DollarSign, GitBranch, Loader2, Target, Zap } from "lucide-react";
import { PageHeader, Spinner } from "../../components/common";
import {
  apiError,
  getV2GenerationTasks,
  runV2GenerationIntelligence,
  type GenerationMetrics,
  type GenerationTaskItem,
} from "../../lib/generate-v2-api";

export default function V2Generation() {
  const { id } = useParams<{ id: string }>();
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [metrics, setMetrics] = useState<GenerationMetrics | null>(null);
  const [tasks, setTasks] = useState<GenerationTaskItem[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!id) return;
    const data = await getV2GenerationTasks(id);
    setMetrics(data.metrics);
    setTasks(
      data.tasks.map((t) => ({
        id: t.id,
        title: t.writingPackage?.sectionMemory?.title ?? t.dagNodeId,
        chapterNum: t.writingPackage?.chapterNum,
        targetModel: t.targetModel,
        expectedLength: t.expectedLength,
        estimatedCostUsd: t.estimatedCostUsd,
        estimatedTimeMs: t.estimatedTimeMs,
        priority: t.priority,
        dependencies: t.dependencies.length,
      }))
    );
  }, [id]);

  useEffect(() => {
    if (!id) return;
    load()
      .catch((e) => setError(apiError(e)))
      .finally(() => setLoading(false));
  }, [id, load]);

  const handleRun = async () => {
    if (!id) return;
    setRunning(true);
    setError("");
    try {
      await runV2GenerationIntelligence(id);
      await load();
    } catch (e) {
      setError(apiError(e));
    } finally {
      setRunning(false);
    }
  };

  if (loading && !metrics) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-ink-400">
        <Spinner className="h-8 w-8" />
        <p className="text-sm">Generation Intelligence…</p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Generation Intelligence"
        subtitle="Phase 2C — Tasks, DAG, cost & token planning (no LLM generation)"
        action={
          id ? (
            <div className="flex gap-3 text-sm">
              <Link to={`/generate/v2/${id}/writing`} className="text-brand-300 hover:underline">
                ← Writing Prep
              </Link>
              <Link to={`/generate/v2/${id}/execution`} className="text-brand-300 hover:underline">
                Execution →
              </Link>
            </div>
          ) : undefined
        }
      />

      {error && <div className="card mb-4 border-red-500/30 p-4 text-sm text-red-400">{error}</div>}

      {metrics && (
        <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard icon={Cpu} label="Generation Tasks" value={metrics.taskCount} />
          <MetricCard icon={DollarSign} label="Est. Cost USD" value={Math.round(metrics.totalEstimatedCostUsd * 100) / 100} prefix="$" />
          <MetricCard icon={Clock} label="Est. Time" value={Math.round(metrics.totalEstimatedTimeMs / 60000)} suffix=" min" />
          <MetricCard icon={GitBranch} label="Parallel Waves" value={metrics.parallelWaves} />
        </div>
      )}

      {metrics && (
        <div className="card mb-6 p-4 text-sm">
          <div className="mb-2 font-semibold text-ink-200">Token Distribution</div>
          <div className="grid gap-2 text-xs text-ink-400 sm:grid-cols-2">
            <div>Input total: {metrics.tokenDistribution.totalInput.toLocaleString()}</div>
            <div>Output total: {metrics.tokenDistribution.totalOutput.toLocaleString()}</div>
            <div>Avg input/task: {metrics.tokenDistribution.avgInputPerTask}</div>
            <div>Avg output/task: {metrics.tokenDistribution.avgOutputPerTask}</div>
            <div>Critical path: {Math.round(metrics.criticalPathMs / 1000)}s</div>
            <div>Validation: {metrics.validationOk ? "OK" : "issues"}</div>
          </div>
        </div>
      )}

      <div className="mb-6">
        <button type="button" className="btn-primary inline-flex items-center gap-2 text-sm" disabled={running} onClick={() => void handleRun()}>
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
          Построить Generation Tasks
        </button>
      </div>

      <div className="space-y-2">
        {tasks.map((t) => (
          <div key={t.id} className="card p-3 text-xs">
            <div className="flex flex-wrap justify-between gap-2">
              <div>
                <span className="text-brand-300">Ch.{t.chapterNum ?? "—"}</span>
                <span className="ml-2 font-semibold text-ink-200">{t.title.slice(0, 70)}</span>
              </div>
              <div className="text-ink-500">
                ${t.estimatedCostUsd.toFixed(3)} · {Math.round(t.estimatedTimeMs / 1000)}s · {t.expectedLength} words
              </div>
            </div>
            <div className="mt-1 text-ink-500">
              Model: {t.targetModel.split("/").pop()} · deps: {t.dependencies} · priority {t.priority}
            </div>
          </div>
        ))}
        {!tasks.length && (
          <div className="card p-6 text-sm text-ink-400">Tasks не построены. Сначала Writing Prep (2B).</div>
        )}
      </div>
    </div>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  suffix = "",
  prefix = "",
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: number;
  suffix?: string;
  prefix?: string;
}) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 text-xs text-ink-400">
        <Icon className="h-3 w-3" /> {label}
      </div>
      <div className="mt-1 text-2xl font-bold text-ink-100">
        {prefix}
        {value}
        {suffix}
      </div>
    </div>
  );
}
