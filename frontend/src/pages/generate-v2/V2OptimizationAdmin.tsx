import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Check, History, RefreshCw, RotateCcw, Settings2 } from "lucide-react";
import { PageHeader, Spinner } from "../../components/common";
import {
  apiError,
  approveV2OptimizationCandidate,
  getV2OptimizationCandidates,
  getV2OptimizationConfigVersions,
  getV2OptimizationDashboard,
  getV2OptimizationHistory,
  getV2OptimizationOverview,
  rejectV2OptimizationCandidate,
  rollbackV2Optimization,
  runV2OptimizationCycle,
  type OptimizationCandidate,
  type OptimizationDashboard,
  type OptimizationOverview,
} from "../../lib/generate-v2-api";

export default function V2OptimizationAdmin() {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [overview, setOverview] = useState<OptimizationOverview | null>(null);
  const [dashboard, setDashboard] = useState<OptimizationDashboard | null>(null);
  const [candidates, setCandidates] = useState<OptimizationCandidate[]>([]);
  const [history, setHistory] = useState<Array<{ id: string; at: string; action: string; summary: string; version?: number }>>([]);
  const [configVersion, setConfigVersion] = useState(0);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [o, d, c, h, cfg] = await Promise.all([
      getV2OptimizationOverview(),
      getV2OptimizationDashboard(),
      getV2OptimizationCandidates(),
      getV2OptimizationHistory(30),
      getV2OptimizationConfigVersions(),
    ]);
    setOverview(o);
    setDashboard(d);
    setCandidates(c.candidates);
    setHistory(h.history);
    setConfigVersion(cfg.active?.version ?? 0);
  }, []);

  useEffect(() => {
    load()
      .catch((e) => setError(apiError(e)))
      .finally(() => setLoading(false));
  }, [load]);

  const onRunCycle = async () => {
    setBusy("cycle");
    setError("");
    try {
      await runV2OptimizationCycle({ skipBenchmarkRun: true });
      await load();
    } catch (e) {
      setError(apiError(e));
    } finally {
      setBusy("");
    }
  };

  const onApprove = async (id: string) => {
    setBusy(id);
    try {
      await approveV2OptimizationCandidate(id);
      await load();
    } catch (e) {
      setError(apiError(e));
    } finally {
      setBusy("");
    }
  };

  const onReject = async (id: string) => {
    setBusy(id);
    try {
      await rejectV2OptimizationCandidate(id);
      await load();
    } catch (e) {
      setError(apiError(e));
    } finally {
      setBusy("");
    }
  };

  const onRollback = async () => {
    setBusy("rollback");
    try {
      await rollbackV2Optimization();
      await load();
    } catch (e) {
      setError(apiError(e));
    } finally {
      setBusy("");
    }
  };

  if (loading && !overview) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-ink-400">
        <Spinner className="h-8 w-8" />
        <p className="text-sm">Adaptive Optimization…</p>
      </div>
    );
  }

  const pending = candidates.filter((c) => c.status === "candidate");

  return (
    <div>
      <PageHeader
        title="Adaptive Optimization Admin"
        subtitle="Phase 5B — Decision Engine, Simulation, Candidates, Rollback"
        action={
          <Link to="/generate/v2" className="text-sm text-brand-300 hover:underline">
            ← V2 Home
          </Link>
        }
      />

      {error && <div className="card mb-4 border-red-500/30 p-4 text-sm text-red-400">{error}</div>}

      <div className="mb-4 flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" disabled={!!busy} onClick={onRunCycle}>
          <RefreshCw className={`mr-2 h-4 w-4 ${busy === "cycle" ? "animate-spin" : ""}`} />
          Run optimization cycle
        </button>
        <button type="button" className="btn btn-secondary" disabled={!!busy || configVersion < 1} onClick={onRollback}>
          <RotateCcw className="mr-2 h-4 w-4" />
          Rollback config
        </button>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={Settings2} label="Active config" value={`v${overview?.activeConfigVersion ?? 0}`} />
        <Stat icon={Check} label="Pending candidates" value={String(overview?.pendingCandidates ?? 0)} />
        <Stat icon={History} label="History entries" value={String(overview?.totalHistory ?? 0)} />
        <Stat icon={RefreshCw} label="Simulations" value={String(dashboard?.simulationsTotal ?? 0)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Pending candidates (Approve / Reject)">
          {pending.length === 0 && <p className="text-sm text-ink-500">No pending candidates. Run optimization cycle.</p>}
          {pending.map((c) => (
            <div key={c.id} className="mb-3 rounded border border-ink-700/50 p-3">
              <div className="mb-1 text-sm font-medium text-ink-100">
                {c.decision.dimension}: {String(c.decision.patch.from)} → {String(c.decision.patch.to)}
              </div>
              <div className="mb-2 text-xs text-ink-500">{c.decision.patch.rationale}</div>
              <div className="mb-2 text-xs text-ink-400">
                Δquality +{c.simulation.qualityDelta} · cost {c.simulation.costDeltaPercent}% · {c.simulation.goldenCases} golden cases
              </div>
              <div className="flex gap-2">
                <button type="button" className="btn btn-sm btn-primary" disabled={!!busy} onClick={() => onApprove(c.id)}>
                  Approve
                </button>
                <button type="button" className="btn btn-sm btn-secondary" disabled={!!busy} onClick={() => onReject(c.id)}>
                  Reject
                </button>
              </div>
            </div>
          ))}
        </Panel>

        <Panel title="Analysis insights (Continuous Learning)">
          {(dashboard?.analysis?.insights ?? []).map((line) => (
            <Row key={line} left={line} />
          ))}
          {(dashboard?.analysis?.promptRanking ?? []).slice(0, 4).map((r) => (
            <Row key={r.label} left={`Prompt: ${r.label}`} right={`${r.score} · n=${r.samples}`} />
          ))}
        </Panel>

        <Panel title="Optimization History">
          {history.slice(0, 12).map((e) => (
            <Row key={e.id} left={e.summary} right={`${e.action} · ${e.at.slice(0, 19)}`} />
          ))}
        </Panel>

        <Panel title="All candidates">
          {candidates.slice(0, 10).map((c) => (
            <Row
              key={c.id}
              left={`${c.decision.dimension} · ${c.status}`}
              right={c.simulation.passed ? "sim OK" : "sim fail"}
            />
          ))}
        </Panel>
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }) {
  return (
    <div className="card p-4">
      <div className="mb-1 flex items-center gap-2 text-xs text-ink-500">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <div className="text-2xl font-semibold text-ink-100">{value}</div>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="card p-4">
      <h3 className="mb-3 text-xs uppercase text-ink-500">{title}</h3>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function Row({ left, right }: { left: string; right?: string }) {
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <span className="truncate text-ink-300">{left}</span>
      {right && <span className="shrink-0 text-ink-500">{right}</span>}
    </div>
  );
}
