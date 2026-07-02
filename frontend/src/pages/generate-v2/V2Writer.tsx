import { useCallback, useEffect, useState, type ComponentType } from "react";
import { Link, useParams } from "react-router-dom";
import { Clock, Cpu, FileText, Loader2, Play, Sparkles } from "lucide-react";
import { PageHeader, Spinner } from "../../components/common";
import {
  apiError,
  getV2WriterResult,
  runV2Writer,
  type WriterMvpResultResponse,
} from "../../lib/generate-v2-api";

export default function V2Writer() {
  const { id } = useParams<{ id: string }>();
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [data, setData] = useState<WriterMvpResultResponse | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!id) return;
    const res = await getV2WriterResult(id);
    setData(res);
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
      await runV2Writer(id);
      await load();
    } catch (e) {
      setError(apiError(e));
    } finally {
      setRunning(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-ink-400">
        <Spinner className="h-8 w-8" />
        <p className="text-sm">Writer MVP…</p>
      </div>
    );
  }

  const output = data?.result?.output;
  const preview = data?.preview;
  const metrics = data?.metrics;

  return (
    <div>
      <PageHeader
        title="Writer MVP"
        subtitle="Phase 3A — Single section writer via stub-claude (Provider Adapter)"
        action={
          id ? (
            <div className="flex gap-3 text-sm">
              <Link to={`/generate/v2/${id}/writer-platform`} className="text-brand-300 hover:underline">
                ← Writer Platform
              </Link>
              <Link to="/generate/v2/writer-quality" className="text-brand-300 hover:underline">
                Quality Suite →
              </Link>
            </div>
          ) : undefined
        }
      />

      {error && <div className="card mb-4 border-red-500/30 p-4 text-sm text-red-400">{error}</div>}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button type="button" className="btn-primary inline-flex items-center gap-2 text-sm" disabled={running} onClick={() => void handleRun()}>
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          Generate Section
        </button>
        <span className="text-xs text-ink-500">
          Status: {data?.status ?? "idle"} · Model: stub-claude/sonnet
        </span>
      </div>

      {preview?.ready && (
        <div className="card mb-6 grid gap-2 p-4 text-sm sm:grid-cols-2">
          <div>
            <span className="text-ink-500">Section:</span>{" "}
            <span className="text-ink-200">{preview.sectionTitle}</span>
          </div>
          <div>
            <span className="text-ink-500">Chapter:</span> {preview.chapterNum}
          </div>
          <div>
            <span className="text-ink-500">Writing Package:</span>{" "}
            <span className="font-mono text-xs">{preview.writingPackageId?.slice(0, 24)}…</span>
          </div>
          <div>
            <span className="text-ink-500">Target words:</span> {preview.expectedLengthWords}
          </div>
        </div>
      )}

      {output && (
        <>
          <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Metric icon={FileText} label="Words" value={output.wordCount} />
            <Metric icon={Cpu} label="Tokens" value={output.tokenUsage.total} />
            <Metric icon={Clock} label="Elapsed" value={output.elapsedTime} suffix=" ms" />
            <Metric icon={Sparkles} label="Quality (stub)" value={output.qualityStub} />
          </div>

          <div className="card mb-6 p-4 text-xs text-ink-400">
            <div className="mb-2 font-semibold text-ink-200">Citations & Claims</div>
            <div>Citations: {output.citationsUsed.join(", ") || "—"}</div>
            <div className="mt-1">Claims: {output.claimsCovered.join(", ") || "—"}</div>
            <div className="mt-1">Artifact: {output.artifactId}</div>
          </div>

          <div className="card p-4">
            <div className="mb-3 font-semibold text-ink-200">Generated Text</div>
            <div className="whitespace-pre-wrap text-sm leading-relaxed text-ink-300">{output.generatedText}</div>
          </div>
        </>
      )}

      {!output && (
        <div className="card p-6 text-sm text-ink-400">
          Section not generated yet. Requires Writing Packages (2B) and Generation Tasks (2C).
        </div>
      )}

      {metrics && metrics.runs > 0 && (
        <div className="card mt-6 grid gap-2 p-4 text-xs text-ink-400 sm:grid-cols-3">
          <div>Runs: {metrics.runs}</div>
          <div>Total input tokens: {metrics.totalInputTokens}</div>
          <div>Total output tokens: {metrics.totalOutputTokens}</div>
          <div>Avg elapsed: {metrics.avgElapsedMs} ms</div>
          <div>Last section: {metrics.lastSectionId ?? "—"}</div>
        </div>
      )}
    </div>
  );
}

function Metric({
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
