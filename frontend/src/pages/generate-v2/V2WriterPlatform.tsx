import { useCallback, useEffect, useState, type ComponentType } from "react";
import { Link, useParams } from "react-router-dom";
import { BookOpen, Cpu, GitBranch, Layers, Loader2, Play, Shield } from "lucide-react";
import { PageHeader, Spinner } from "../../components/common";
import {
  apiError,
  getV2WriterPlatform,
  getV2WriterPlatformAgents,
  getV2WriterPlatformContracts,
  getV2WriterPlatformStateMachine,
  runV2WriterPlatform,
  type WriterPlatformData,
} from "../../lib/generate-v2-api";

const STATE_COLOR: Record<string, string> = {
  Approved: "text-emerald-400",
  Running: "text-amber-400",
  Failed: "text-red-400",
  Idle: "text-ink-400",
};

export default function V2WriterPlatform() {
  const { id } = useParams<{ id: string }>();
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [platform, setPlatform] = useState<WriterPlatformData | null>(null);
  const [agents, setAgents] = useState<Awaited<ReturnType<typeof getV2WriterPlatformAgents>> | null>(null);
  const [contracts, setContracts] = useState<Awaited<ReturnType<typeof getV2WriterPlatformContracts>> | null>(null);
  const [stateMachine, setStateMachine] = useState<Awaited<ReturnType<typeof getV2WriterPlatformStateMachine>> | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [p, a, c, sm] = await Promise.all([
      getV2WriterPlatform(id),
      getV2WriterPlatformAgents(),
      getV2WriterPlatformContracts(),
      getV2WriterPlatformStateMachine(),
    ]);
    setPlatform(p);
    setAgents(a);
    setContracts(c);
    setStateMachine(sm);
  }, [id]);

  useEffect(() => {
    load()
      .catch((e) => setError(apiError(e)))
      .finally(() => setLoading(false));
  }, [load]);

  const handleRun = async () => {
    setRunning(true);
    setError("");
    try {
      await runV2WriterPlatform(id);
      await load();
    } catch (e) {
      setError(apiError(e));
    } finally {
      setRunning(false);
    }
  };

  if (loading && !platform) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-ink-400">
        <Spinner className="h-8 w-8" />
        <p className="text-sm">Writer Platform…</p>
      </div>
    );
  }

  const lastRun = platform?.lastRun;
  const chain = agents?.chain ?? [];

  return (
    <div>
      <PageHeader
        title="Writer Platform Monitor"
        subtitle="Phase 2E — Multi-agent chain architecture (no LLM, no text generation)"
        action={
          id ? (
            <div className="flex gap-3 text-sm">
              <Link to={`/generate/v2/${id}/execution`} className="text-brand-300 hover:underline">
                ← Execution
              </Link>
              <Link to={`/generate/v2/${id}/writer`} className="text-brand-300 hover:underline">
                Writer MVP →
              </Link>
            </div>
          ) : (
            <div className="flex gap-3 text-sm">
              <Link to="/generate/v2" className="text-brand-300 hover:underline">
                ← V2 Home
              </Link>
              <Link to="/generate/v2/runtime" className="text-brand-300 hover:underline">
                LLM Runtime →
              </Link>
            </div>
          )
        }
      />

      {error && <div className="card mb-4 border-red-500/30 p-4 text-sm text-red-400">{error}</div>}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button type="button" className="btn-primary inline-flex items-center gap-2 text-sm" disabled={running} onClick={() => void handleRun()}>
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          Stub Run
        </button>
        <span className="text-xs text-ink-500">
          LLM: off · Text gen: off · Phase {platform?.phase ?? "2E"}
        </span>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card icon={GitBranch} label="Agents" value={platform?.agentCount ?? 0} />
        <Card icon={Layers} label="Contracts" value={contracts?.agents.length ?? 0} />
        <Card icon={Shield} label="Validation" value={platform?.validation?.ok ? 1 : 0} suffix={platform?.validation?.ok ? " OK" : " issues"} />
        <Card icon={Cpu} label="Est. cost" value={Math.round((lastRun?.execution.cost.estimatedUsd ?? 0.72) * 100) / 100} prefix="$" />
      </div>

      <div className="card mb-6 p-4">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink-200">
          <GitBranch className="h-4 w-4" /> Multi-Agent Chain
        </div>
        <div className="flex flex-wrap gap-2">
          {chain.map((a, i) => (
            <div key={a.agentId} className="flex items-center gap-1 text-xs">
              {i > 0 && <span className="text-ink-600">→</span>}
              <span className="rounded bg-ink-900 px-2 py-1 text-ink-300">{a.label}</span>
            </div>
          ))}
          <span className="text-ink-600">→</span>
          <span className="rounded bg-brand-900/40 px-2 py-1 text-brand-300">Approved Section</span>
        </div>
      </div>

      {lastRun && (
        <div className="card mb-6 p-4 text-sm">
          <div className="mb-2 font-semibold text-ink-200">Last Stub Run</div>
          <div className="grid gap-2 text-xs text-ink-400 sm:grid-cols-3">
            <div>
              Session: <span className="text-ink-300">{lastRun.session.id.slice(0, 20)}…</span>
            </div>
            <div>
              State:{" "}
              <span className={STATE_COLOR[lastRun.session.state] ?? "text-ink-300"}>{lastRun.session.state}</span>
            </div>
            <div>Agents run: {lastRun.execution.statistics.agentsRun}</div>
            <div>Quality: {lastRun.execution.quality?.overallScore ?? "—"}</div>
            <div>Retries: {lastRun.execution.statistics.retryCount}</div>
            <div>Duration: {lastRun.execution.statistics.totalDurationMs} ms</div>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink-200">
            <BookOpen className="h-4 w-4" /> Agent Contracts
          </div>
          <div className="max-h-96 space-y-2 overflow-y-auto">
            {(contracts?.agents ?? []).map((a) => (
              <div key={a.agentId} className="card p-3 text-xs">
                <div className="font-semibold text-ink-200">{a.label}</div>
                <div className="text-ink-500">{a.role}</div>
                <div className="mt-1 text-ink-600">
                  In: {a.inputSchema.length} · Out: {a.outputSchema.length} · Artifact: {a.artifactKind}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-2 text-sm font-semibold text-ink-200">Artifacts & State Machine</div>
          <div className="card mb-4 max-h-44 overflow-y-auto p-3 text-xs">
            {(platform?.artifacts ?? []).map((a) => (
              <div key={a.kind} className="border-b border-ink-800/40 py-1 text-ink-400">
                <span className="text-brand-300">{a.label}</span> — {a.kind}
              </div>
            ))}
          </div>
          <div className="card p-3 text-xs text-ink-400">
            <div className="mb-2 font-semibold text-ink-200">Writer States</div>
            <div className="flex flex-wrap gap-1">
              {(stateMachine?.states ?? []).map((s) => (
                <span key={s} className="rounded bg-ink-900 px-1.5 py-0.5">
                  {s}
                </span>
              ))}
            </div>
            <div className="mt-2 text-ink-600">Transitions: {stateMachine?.transitions.length ?? 0}</div>
          </div>

          {lastRun?.execution.artifacts && (
            <div className="card mt-4 max-h-48 overflow-y-auto p-3 text-xs">
              <div className="mb-2 font-semibold text-ink-200">Run Artifacts (stub)</div>
              {lastRun.execution.artifacts.map((art) => (
                <div key={art.id} className="border-b border-ink-800/40 py-1 text-ink-500">
                  {art.kind} · score {(art.payload as { score?: number }).score ?? "—"}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Card({
  icon: Icon,
  label,
  value,
  prefix = "",
  suffix = "",
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: number;
  prefix?: string;
  suffix?: string;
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
