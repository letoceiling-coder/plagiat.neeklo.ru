import { useCallback, useEffect, useState, type ComponentType } from "react";
import { Link, useParams } from "react-router-dom";
import { BookOpen, CheckCircle2, Loader2, Package, Target, Zap } from "lucide-react";
import { PageHeader, Spinner } from "../../components/common";
import {
  apiError,
  getV2WritingPackages,
  runV2WritingPrep,
  type WritingMetrics,
  type WritingReadinessReport,
} from "../../lib/generate-v2-api";

export default function V2Writing() {
  const { id } = useParams<{ id: string }>();
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [readiness, setReadiness] = useState<WritingReadinessReport | null>(null);
  const [metrics, setMetrics] = useState<WritingMetrics | null>(null);
  const [chapters, setChapters] = useState<
    Array<{ chapterNum: number; title: string; readinessScore: number; sizeBytes: number; sections: unknown[] }>
  >([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!id) return;
    const data = await getV2WritingPackages(id);
    setReadiness(data.readiness);
    setMetrics(data.metrics);
    setChapters(
      (data.chapterPackages as Array<{
        chapterNum: number;
        title: string;
        readinessScore: number;
        sizeBytes: number;
        sections: unknown[];
      }>) ?? []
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
      await runV2WritingPrep(id);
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
        <p className="text-sm">Writing Preparation…</p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Writing Preparation"
        subtitle="Phase 2B — Writing Packages, context, token budget (no LLM writer)"
        action={
          id ? (
            <div className="flex gap-3 text-sm">
              <Link to={`/generate/v2/${id}/plan`} className="text-brand-300 hover:underline">
                ← Plan
              </Link>
              <Link to={`/generate/v2/${id}/generation`} className="text-brand-300 hover:underline">
                Generation →
              </Link>
            </div>
          ) : undefined
        }
      />

      {error && <div className="card mb-4 border-red-500/30 p-4 text-sm text-red-400">{error}</div>}

      {readiness && (
        <div className="card mb-6 flex flex-wrap items-center justify-between gap-4 p-4">
          <div className="flex items-center gap-3">
            {readiness.passed ? (
              <CheckCircle2 className="h-8 w-8 text-emerald-400" />
            ) : (
              <Target className="h-8 w-8 text-amber-400" />
            )}
            <div>
              <div className="text-2xl font-bold text-ink-100">
                {readiness.score}
                <span className="text-base font-normal text-ink-400"> / 100</span>
              </div>
              <div className="text-xs text-ink-400">
                Writing Readiness · threshold {readiness.threshold} · sections {readiness.sectionsReady}/
                {readiness.sectionsTotal}
              </div>
            </div>
          </div>
        </div>
      )}

      {metrics && (
        <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard icon={Package} label="Section Packages" value={metrics.sectionPackages} />
          <MetricCard icon={BookOpen} label="Avg Package Size" value={Math.round(metrics.avgPackageSizeBytes / 1024)} suffix=" KB" />
          <MetricCard icon={Zap} label="Avg Token Used" value={metrics.avgTokenUsed} />
          <MetricCard icon={Target} label="Token Remaining" value={metrics.avgTokenRemaining} />
        </div>
      )}

      {metrics && (
        <div className="card mb-6 p-4 text-sm text-ink-300">
          <div className="font-semibold text-ink-200">Token Budget</div>
          <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
            <div>Total budget (all sections): {metrics.totalTokenBudget.toLocaleString()} tokens</div>
            <div>Avg used per section: {metrics.avgTokenUsed} / 7000</div>
            <div>Chapter packages: {metrics.chapterPackages}</div>
            <div>Validation: {metrics.validationOk ? "OK" : "issues"}</div>
          </div>
        </div>
      )}

      <div className="mb-6">
        <button type="button" className="btn-primary inline-flex items-center gap-2 text-sm" disabled={running} onClick={() => void handleRun()}>
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Package className="h-4 w-4" />}
          Построить Writing Packages
        </button>
      </div>

      <div className="space-y-3">
        {chapters.map((ch) => (
          <div key={ch.chapterNum} className="card p-4">
            <div className="flex justify-between text-sm">
              <div>
                <span className="text-xs text-brand-300">Глава {ch.chapterNum}</span>
                <h3 className="font-semibold text-ink-100">{ch.title}</h3>
              </div>
              <div className="text-right text-xs text-ink-400">
                <div>readiness {ch.readinessScore}%</div>
                <div>{Math.round(ch.sizeBytes / 1024)} KB · {ch.sections?.length ?? 0} sections</div>
              </div>
            </div>
            <p className="mt-2 text-xs text-ink-500">
              Package includes: Research Card, Knowledge Graph, Evidence Packs, Chapter/Section Plan, Claims, Evidence,
              Citations, Memories, Context Summary, Token Budget, Priority
            </p>
          </div>
        ))}
        {!chapters.length && (
          <div className="card p-6 text-sm text-ink-400">Writing packages не построены. Сначала Plan (2A).</div>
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
