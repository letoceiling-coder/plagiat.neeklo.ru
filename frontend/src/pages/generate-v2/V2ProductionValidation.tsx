import { useCallback, useEffect, useState, type ComponentType } from "react";
import { Link } from "react-router-dom";
import { Activity, DollarSign, Gauge, Loader2, Play, ShieldCheck, TrendingUp } from "lucide-react";
import { PageHeader, Spinner } from "../../components/common";
import {
  apiError,
  getV2ProductionValidation,
  getV2ProductionValidationDashboards,
  runV2ProductionValidation,
  type ProductionValidationOverview,
  type ProductionValidationDashboards,
} from "../../lib/generate-v2-api";

export default function V2ProductionValidation() {
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [overview, setOverview] = useState<ProductionValidationOverview | null>(null);
  const [dashboards, setDashboards] = useState<ProductionValidationDashboards | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [o, d] = await Promise.all([getV2ProductionValidation(), getV2ProductionValidationDashboards()]);
    setOverview(o);
    setDashboards(d);
  }, []);

  useEffect(() => {
    load()
      .catch((e) => setError(apiError(e)))
      .finally(() => setLoading(false));
  }, [load]);

  const handleRun = async (quick?: boolean) => {
    setRunning(true);
    setError("");
    try {
      await runV2ProductionValidation({ quick });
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
        <p className="text-sm">Production Validation Suite…</p>
      </div>
    );
  }

  const last = overview?.lastRun;
  const scenarios = last?.scenarios ?? [];

  return (
    <div>
      <PageHeader
        title="Production Validation"
        subtitle="Phase 4B — Environment, load, stress, dashboards (no architecture changes)"
        action={
          <Link to="/generate/v2" className="text-sm text-brand-300 hover:underline">
            ← V2 Home
          </Link>
        }
      />

      {error && <div className="card mb-4 border-red-500/30 p-4 text-sm text-red-400">{error}</div>}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button type="button" className="btn-primary inline-flex items-center gap-2 text-sm" disabled={running} onClick={() => void handleRun(true)}>
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          Run Validation (quick)
        </button>
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs ${overview?.productionReady ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-300"}`}>
          <ShieldCheck className="h-3 w-3" />
          {overview?.productionReady ? "Production Ready" : "Not Ready"} · {overview?.readinessScore ?? 0}/100
        </span>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={TrendingUp} label="Readiness" value={String(overview?.readinessScore ?? "—")} suffix="/100" />
        <StatCard icon={Gauge} label="Avg Quality" value={String(dashboards?.quality.avgQualityScore ?? "—")} />
        <StatCard icon={DollarSign} label="Suite Cost" value={dashboards?.cost.totalCostUsd != null ? `$${dashboards.cost.totalCostUsd}` : "—"} />
        <StatCard icon={Activity} label="Stress p95" value={dashboards?.latency.stressP95Ms != null ? `${dashboards.latency.stressP95Ms}ms` : "—"} />
      </div>

      <h2 className="mb-2 text-sm font-medium text-ink-200">Validators</h2>
      <div className="card mb-6 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-ink-500">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Status</th>
              <th className="p-3">Message</th>
            </tr>
          </thead>
          <tbody>
            {(last?.validators ?? []).map((v) => (
              <tr key={v.id} className="border-t border-ink-800/50">
                <td className="p-3">{v.name}</td>
                <td className="p-3">
                  <StatusBadge status={v.status} />
                </td>
                <td className="p-3 text-ink-400">{v.message}</td>
              </tr>
            ))}
            {!last?.validators?.length && (
              <tr>
                <td colSpan={3} className="p-3 text-ink-500">
                  No run yet — click Run Validation
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <h2 className="mb-2 text-sm font-medium text-ink-200">Scenarios (10 / 50 / 100 / 1000)</h2>
      <div className="card mb-6 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-ink-500">
            <tr>
              <th className="p-3">Scenario</th>
              <th className="p-3">Topics</th>
              <th className="p-3">Cost</th>
              <th className="p-3">Time</th>
              <th className="p-3">Success</th>
              <th className="p-3">Quality</th>
              <th className="p-3">Memory</th>
              <th className="p-3">CPU</th>
            </tr>
          </thead>
          <tbody>
            {scenarios.map((s) => (
              <tr key={s.scenarioId} className="border-t border-ink-800/50">
                <td className="p-3">{s.label}</td>
                <td className="p-3">{s.topicCount}</td>
                <td className="p-3">${s.costUsd}</td>
                <td className="p-3">{Math.round(s.durationMs / 1000)}s</td>
                <td className="p-3">{s.successRate}%</td>
                <td className="p-3">{s.qualityScore}</td>
                <td className="p-3">{s.resources.memoryMb.peak}MB</td>
                <td className="p-3">{s.resources.cpuPercent.peak}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mb-2 text-sm font-medium text-ink-200">Dashboards</h2>
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="card p-4">
          <h3 className="mb-2 text-xs uppercase text-ink-500">Regression</h3>
          {(dashboards?.regression.history ?? []).slice(0, 5).map((h) => (
            <div key={h.runId} className="flex justify-between border-t border-ink-800/40 py-2 text-sm first:border-0">
              <span className="text-ink-400">{new Date(h.at).toLocaleString()}</span>
              <span>
                score {h.readinessScore} · q {h.avgQuality}
              </span>
            </div>
          ))}
        </div>
        <div className="card p-4">
          <h3 className="mb-2 text-xs uppercase text-ink-500">Cost by scenario</h3>
          {(dashboards?.cost.byScenario ?? []).map((c) => (
            <div key={c.scenarioId} className="flex justify-between border-t border-ink-800/40 py-2 text-sm first:border-0">
              <span>{c.scenarioId}</span>
              <span>${c.costUsd}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  suffix,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: string;
  suffix?: string;
}) {
  return (
    <div className="card p-4">
      <div className="mb-1 flex items-center gap-2 text-xs text-ink-500">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <div className="text-2xl font-semibold text-ink-100">
        {value}
        {suffix && <span className="text-sm font-normal text-ink-500">{suffix}</span>}
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const cls =
    status === "pass"
      ? "text-emerald-400"
      : status === "fail"
        ? "text-red-400"
        : status === "warn"
          ? "text-amber-400"
          : "text-ink-500";
  return <span className={cls}>{status}</span>;
}
