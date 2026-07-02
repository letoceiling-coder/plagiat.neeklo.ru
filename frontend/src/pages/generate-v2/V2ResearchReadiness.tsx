import { useCallback, useEffect, useState, type ComponentType } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  BarChart3,
  BookOpenCheck,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Scale,
  Target,
  XCircle,
} from "lucide-react";
import { PageHeader, Spinner } from "../../components/common";
import {
  apiError,
  getV2ResearchReadiness,
  runV2ResearchReadiness,
  type ChapterReadinessItem,
  type MissingEvidenceItem,
  type ResearchReadinessMetrics,
  type ResearchReadinessReport,
  type SourceBalanceEntry,
} from "../../lib/generate-v2-api";

function decisionLabel(action: string) {
  if (action === "proceed") return "Proceed to plan";
  if (action === "retry_discovery") return "Retry Discovery";
  if (action === "retry_verification") return "Retry Verification";
  return action;
}

export default function V2ResearchReadiness() {
  const { id } = useParams<{ id: string }>();
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [metrics, setMetrics] = useState<ResearchReadinessMetrics | null>(null);
  const [report, setReport] = useState<ResearchReadinessReport | null>(null);
  const [status, setStatus] = useState("pending");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!id) return;
    const data = await getV2ResearchReadiness(id);
    setStatus(data.status);
    setMetrics(data.metrics);
    setReport(data.report);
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
      const data = await runV2ResearchReadiness(id);
      setMetrics(data.metrics);
      setReport(data.report);
      setStatus("ready");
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
        <p className="text-sm">Research Readiness…</p>
      </div>
    );
  }

  const passed = metrics?.passed ?? false;
  const decision = report?.decision;

  return (
    <div>
      <PageHeader
        title="Research Readiness"
        subtitle="Phase 1C.4 — coverage, balance, and workflow gate before planning"
        action={
          id ? (
            <div className="flex gap-3 text-sm">
              <Link to={`/generate/v2/${id}/evidence-packs`} className="text-brand-300 hover:underline">
                ← Evidence Packs
              </Link>
              <Link to={`/generate/v2/${id}/plan`} className="text-brand-300 hover:underline">
                Plan →
              </Link>
            </div>
          ) : undefined
        }
      />

      {error && <div className="card mb-4 border-red-500/30 p-4 text-sm text-red-400">{error}</div>}

      {metrics && (
        <>
          <div className="card mb-6 flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-3">
              {passed ? (
                <CheckCircle2 className="h-8 w-8 text-emerald-400" />
              ) : (
                <XCircle className="h-8 w-8 text-amber-400" />
              )}
              <div>
                <div className="text-2xl font-bold text-ink-100">
                  {metrics.readinessScore}
                  <span className="text-base font-normal text-ink-400"> / 100</span>
                </div>
                <div className="text-xs text-ink-400">
                  Threshold {metrics.threshold} · {passed ? "PASSED" : "BELOW THRESHOLD"} · status {status}
                </div>
              </div>
            </div>
            {decision && (
              <div className="text-right text-sm">
                <div className="font-semibold text-brand-300">{decisionLabel(decision.action)}</div>
                <div className="max-w-md text-xs text-ink-400">{decision.reason}</div>
              </div>
            )}
          </div>

          <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard icon={Target} label="Task Coverage" value={metrics.taskCoverage} suffix="%" />
            <MetricCard icon={BookOpenCheck} label="Objective Coverage" value={metrics.objectiveCoverage} suffix="%" />
            <MetricCard icon={BarChart3} label="Evidence Coverage" value={metrics.evidenceCoverage} suffix="%" />
            <MetricCard icon={Scale} label="Source Balance" value={metrics.sourceBalance} suffix="%" />
          </div>

          <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard icon={Target} label="Citation Coverage" value={metrics.citationCoverage} suffix="%" />
            <MetricCard icon={BarChart3} label="Evidence Diversity" value={metrics.evidenceDiversity} />
            <MetricCard icon={BookOpenCheck} label="Chapter Readiness" value={metrics.chapterReadinessAvg} suffix="%" />
            <MetricCard icon={Target} label="Completeness" value={metrics.researchCompleteness} suffix="%" />
          </div>
        </>
      )}

      {report && report.chapterReadiness.length > 0 && (
        <div className="card mb-6 p-4">
          <h3 className="mb-3 text-sm font-semibold text-ink-200">Chapter Readiness</h3>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {report.chapterReadiness.map((ch: ChapterReadinessItem) => (
              <div key={ch.packKey} className="rounded border border-white/5 p-3 text-xs">
                <div className="flex justify-between">
                  <span className="font-semibold text-ink-200">Ch.{ch.chapterNum}</span>
                  <span className={ch.ready ? "text-emerald-400" : "text-amber-400"}>{ch.score}%</span>
                </div>
                <div className="mt-1 text-ink-400">{ch.title}</div>
                <div className="mt-2 flex gap-2 text-ink-500">
                  <span>claims {ch.claimCount}</span>
                  <span>ev {ch.evidenceCount}</span>
                  <span>cit {ch.citationCount}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {report && report.missingEvidence.length > 0 && (
        <div className="card mb-6 p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-300">
            <AlertTriangle className="h-4 w-4" /> Missing Evidence ({report.missingEvidence.length})
          </div>
          <ul className="space-y-1 text-xs text-ink-300">
            {report.missingEvidence.slice(0, 12).map((m: MissingEvidenceItem) => (
              <li key={`${m.kind}-${m.label.slice(0, 40)}`}>
                [{m.kind}] {m.label.slice(0, 90)} — {m.reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      {report && report.sourceBalance.distribution.length > 0 && (
        <div className="card mb-6 p-4">
          <h3 className="mb-3 text-sm font-semibold text-ink-200">Source Balance</h3>
          <div className="mb-2 text-xs text-ink-400">
            Score {report.sourceBalance.score}% · dominant share {(report.sourceBalance.dominantShare * 100).toFixed(0)}%
          </div>
          <ul className="space-y-1 text-xs text-ink-300">
            {report.sourceBalance.distribution.slice(0, 8).map((s: SourceBalanceEntry) => (
              <li key={s.sourceId} className="flex justify-between gap-2">
                <span>{s.title.slice(0, 70)}</span>
                <span className="text-ink-500">{(s.share * 100).toFixed(0)}% · {s.provider}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mb-4">
        <button type="button" className="btn-primary inline-flex items-center gap-2 text-sm" disabled={running} onClick={() => void handleRun()}>
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Оценить Research Readiness
        </button>
      </div>

      {!metrics && !loading && (
        <div className="card p-6 text-sm text-ink-400">
          Readiness не рассчитан. Сначала Evidence Packs, затем запустите оценку.
        </div>
      )}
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
