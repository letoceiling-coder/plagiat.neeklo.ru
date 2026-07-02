import { useCallback, useEffect, useState, type ComponentType } from "react";
import { Link } from "react-router-dom";
import { Activity, Cpu, Database, Loader2, Play, Server, Shield } from "lucide-react";
import { PageHeader, Spinner } from "../../components/common";
import {
  apiError,
  getV2Runtime,
  getV2RuntimeMetrics,
  getV2RuntimeModels,
  getV2RuntimeProviders,
  runV2RuntimeTest,
  type RuntimeOverviewData,
} from "../../lib/generate-v2-api";

export default function V2Runtime() {
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [overview, setOverview] = useState<RuntimeOverviewData | null>(null);
  const [providers, setProviders] = useState<Awaited<ReturnType<typeof getV2RuntimeProviders>> | null>(null);
  const [models, setModels] = useState<Awaited<ReturnType<typeof getV2RuntimeModels>> | null>(null);
  const [metrics, setMetrics] = useState<Awaited<ReturnType<typeof getV2RuntimeMetrics>> | null>(null);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string; latencyMs?: number } | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [o, p, m, met] = await Promise.all([
      getV2Runtime(),
      getV2RuntimeProviders(),
      getV2RuntimeModels(),
      getV2RuntimeMetrics(),
    ]);
    setOverview(o);
    setProviders(p);
    setModels(m);
    setMetrics(met);
  }, []);

  useEffect(() => {
    load()
      .catch((e) => setError(apiError(e)))
      .finally(() => setLoading(false));
  }, [load]);

  const handleTest = async () => {
    setRunning(true);
    setError("");
    try {
      const r = await runV2RuntimeTest();
      setTestResult({ ok: r.ok, message: r.message, latencyMs: r.response?.latencyMs });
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
        <p className="text-sm">LLM Runtime…</p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="LLM Runtime & Provider Platform"
        subtitle="Phase 2F — Provider infrastructure, stub only (no LLM calls, no text generation)"
        action={
          <Link to="/generate/v2/writer-platform" className="text-sm text-brand-300 hover:underline">
            ← Writer Platform
          </Link>
        }
      />

      {error && <div className="card mb-4 border-red-500/30 p-4 text-sm text-red-400">{error}</div>}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button type="button" className="btn-primary inline-flex items-center gap-2 text-sm" disabled={running} onClick={() => void handleTest()}>
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          Stub Test
        </button>
        <span className="text-xs text-ink-500">LLM: off · Text gen: off · All providers STUB</span>
      </div>

      {testResult && (
        <div className="card mb-4 p-3 text-xs text-ink-400">
          Test: {testResult.ok ? "OK" : "FAIL"} — {testResult.message}
          {testResult.latencyMs != null && ` (${testResult.latencyMs} ms)`}
        </div>
      )}

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card icon={Server} label="Providers" value={overview?.providerCount ?? 0} />
        <Card icon={Database} label="Models" value={overview?.modelCount ?? 0} />
        <Card icon={Shield} label="Health" value={overview?.health?.ok ? 1 : 0} suffix={overview?.health?.ok ? " OK" : " issues"} />
        <Card icon={Activity} label="Requests" value={metrics?.totalRequests ?? 0} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <div className="mb-2 text-sm font-semibold text-ink-200">Provider Registry</div>
          <div className="max-h-64 space-y-2 overflow-y-auto">
            {(providers?.providers ?? []).map((p) => (
              <div key={p.id} className="card p-3 text-xs">
                <div className="font-semibold text-ink-200">{p.label}</div>
                <div className="text-ink-500">
                  {p.id} · priority {p.configuration.priority} · STUB
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-2 text-sm font-semibold text-ink-200">Model Registry</div>
          <div className="max-h-64 space-y-2 overflow-y-auto">
            {(models?.models ?? []).map((m) => (
              <div key={m.id} className="card p-3 text-xs">
                <div className="font-semibold text-ink-200">{m.modelName}</div>
                <div className="text-ink-500">
                  {m.providerId} · ctx {m.maxContext.toLocaleString()} · {m.capabilities.slice(0, 4).join(", ")}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card mt-6 p-4">
        <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink-200">
          <Cpu className="h-4 w-4" /> Capability Matrix
        </div>
        <div className="overflow-x-auto text-xs">
          <table className="w-full text-left text-ink-400">
            <thead>
              <tr className="border-b border-ink-800">
                <th className="py-2 pr-4">Capability</th>
                <th className="py-2">Models</th>
              </tr>
            </thead>
            <tbody>
              {(overview?.capabilityMatrix ?? []).map((row) => (
                <tr key={row.capability} className="border-b border-ink-900/50">
                  <td className="py-2 pr-4 text-ink-300">{row.label}</td>
                  <td className="py-2">{row.models.join(", ") || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {metrics && (
        <div className="card mt-6 grid gap-2 p-4 text-xs text-ink-400 sm:grid-cols-3">
          <div>Success: {metrics.successfulRequests}</div>
          <div>Failed: {metrics.failedRequests}</div>
          <div>Fallbacks: {metrics.fallbackCount}</div>
          <div>Avg latency: {metrics.avgLatencyMs} ms</div>
          <div>Total tokens: {metrics.totalTokens}</div>
          <div>Est. cost: ${metrics.totalCostUsd.toFixed(4)}</div>
        </div>
      )}
    </div>
  );
}

function Card({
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
