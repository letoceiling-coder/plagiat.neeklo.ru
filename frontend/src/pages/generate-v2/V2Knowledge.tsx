import { useCallback, useEffect, useState, type ComponentType } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, BookOpen, ChevronDown, ChevronUp, Database, GitMerge, Loader2, Network, Sparkles, Tags } from "lucide-react";
import { PageHeader, Spinner } from "../../components/common";
import {
  apiError,
  getV2Knowledge,
  getV2KnowledgeDetail,
  getV2KnowledgeGraph,
  getV2KnowledgeNormalization,
  runV2KnowledgeExtraction,
  runV2KnowledgeNormalization,
  type KnowledgeGraphSnapshot,
  type KnowledgeListItem,
  type KnowledgeMetrics,
  type KnowledgeObject,
  type NormalizationMetrics,
  type KnowledgeValidationReport,
} from "../../lib/generate-v2-api";

function ObjectCard({ item, projectId }: { item: KnowledgeListItem; projectId: string }) {
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<KnowledgeObject | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const loadDetail = async () => {
    if (detail || loadingDetail) return;
    setLoadingDetail(true);
    try {
      const data = await getV2KnowledgeDetail(projectId, item.sourceId);
      setDetail(data.object);
    } finally {
      setLoadingDetail(false);
    }
  };

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) void loadDetail();
  };

  return (
    <div className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-ink-100">{item.sourceTitle}</h3>
          <p className="mt-2 text-xs leading-relaxed text-ink-300">{item.summary}</p>
        </div>
        <div className="text-right text-xs text-ink-400">
          <div>score {item.sourceScore}</div>
          <div className="mt-1 text-ink-500">{new Date(item.ingestedAt).toLocaleString()}</div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <span className="rounded bg-white/5 px-2 py-1 text-ink-300">Claims: {item.claimCount}</span>
        <span className="rounded bg-white/5 px-2 py-1 text-ink-300">Entities: {item.entityCount}</span>
        <span className="rounded bg-white/5 px-2 py-1 text-ink-300">Concepts: {item.conceptCount}</span>
        <span className="rounded bg-white/5 px-2 py-1 text-ink-300">Relations: {item.relationCount}</span>
        <span className="rounded bg-white/5 px-2 py-1 text-ink-300">Evidence: {item.evidenceCount}</span>
      </div>

      <button type="button" className="btn-secondary mt-3 inline-flex items-center gap-1 text-xs" onClick={toggle}>
        {open ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        Knowledge Object
      </button>

      {open && (
        <div className="mt-4 space-y-4 border-t border-white/5 pt-4">
          {loadingDetail && (
            <div className="flex items-center gap-2 text-xs text-ink-400">
              <Loader2 className="h-3 w-3 animate-spin" /> Загрузка…
            </div>
          )}
          {detail && (
            <>
              <Section title="Claims" items={detail.claims.map((c) => c.text)} />
              <Section title="Entities" items={detail.entities.map((e) => `${e.label} (${e.entityType})`)} />
              <Section title="Concepts" items={detail.concepts.map((c) => c.label)} />
              <Section
                title="Relations"
                items={detail.relations.map((r) => `${r.fromKind}:${r.relType}→${r.toKind}`)}
              />
              <Section title="Evidence" items={detail.evidence.map((e) => e.excerpt.slice(0, 120) + "…")} />
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Section({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <div className="mb-1 text-xs font-semibold uppercase text-ink-400">{title}</div>
      <ul className="space-y-1 text-xs text-ink-300">
        {items.slice(0, 8).map((line) => (
          <li key={line.slice(0, 40)}>• {line}</li>
        ))}
        {items.length > 8 && <li className="text-ink-500">…ещё {items.length - 8}</li>}
      </ul>
    </div>
  );
}

export default function V2Knowledge() {
  const { id } = useParams<{ id: string }>();
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<"pending" | "ingesting" | "ready" | "empty">("pending");
  const [items, setItems] = useState<KnowledgeListItem[]>([]);
  const [metrics, setMetrics] = useState<KnowledgeMetrics | null>(null);
  const [normMetrics, setNormMetrics] = useState<NormalizationMetrics | null>(null);
  const [validation, setValidation] = useState<KnowledgeValidationReport | null>(null);
  const [graph, setGraph] = useState<KnowledgeGraphSnapshot | null>(null);
  const [normStatus, setNormStatus] = useState<"pending" | "normalizing" | "ready">("pending");
  const [runningNorm, setRunningNorm] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!id) return;
    const [data, norm] = await Promise.all([getV2Knowledge(id), getV2KnowledgeNormalization(id)]);
    setStatus(data.status);
    setItems(data.items);
    setMetrics(data.metrics);
    setNormMetrics(norm.metrics);
    setValidation(norm.validation);
    setNormStatus(norm.status);
    if (norm.status === "ready") {
      try {
        const g = await getV2KnowledgeGraph(id);
        setGraph(g.graph);
      } catch {
        setGraph(null);
      }
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    const tick = async () => {
      try {
        await load();
        if (!cancelled) setLoading(false);
      } catch (e) {
        if (!cancelled) {
          setError(apiError(e));
          setLoading(false);
        }
      }
    };
    tick();
    const interval = setInterval(() => {
      if (status === "ingesting" || status === "pending") void tick();
    }, 2500);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [id, load, status]);

  const handleRun = async () => {
    if (!id) return;
    setRunning(true);
    setError("");
    try {
      const data = await runV2KnowledgeExtraction(id);
      setStatus(data.status);
      setItems(data.items);
      setMetrics(data.metrics);
    } catch (e) {
      setError(apiError(e));
    } finally {
      setRunning(false);
    }
  };

  const handleRunNorm = async () => {
    if (!id) return;
    setRunningNorm(true);
    setError("");
    try {
      const data = await runV2KnowledgeNormalization(id);
      setNormMetrics(data.stats);
      setValidation(data.graph.validation);
      setGraph(data.graph.graph);
      setNormStatus("ready");
      await load();
    } catch (e) {
      setError(apiError(e));
    } finally {
      setRunningNorm(false);
    }
  };

  if (loading && !items.length) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-ink-400">
        <Spinner className="h-8 w-8" />
        <p className="text-sm">Knowledge Store…</p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Knowledge Store"
        subtitle="Knowledge Objects + Normalization (1C.2) — graph without embeddings"
        action={
          id ? (
            <div className="flex gap-3 text-sm">
              <Link to={`/generate/v2/${id}/evidence-packs`} className="text-brand-300 hover:underline">
                Evidence Packs →
              </Link>
              <Link to={`/generate/v2/${id}/sources/verification`} className="text-ink-400 hover:underline">
                ← Verification
              </Link>
              <Link to={`/generate/v2/${id}/research`} className="text-ink-400 hover:underline">
                Research
              </Link>
            </div>
          ) : undefined
        }
      />

      {(status === "ingesting" || status === "pending") && (
        <div className="card mb-4 flex items-center gap-2 p-4 text-sm text-ink-300">
          <Loader2 className="h-4 w-4 animate-spin" /> Извлечение знаний…
        </div>
      )}

      {error && <div className="card mb-4 border-red-500/30 p-4 text-sm text-red-400">{error}</div>}

      {metrics && (
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <MetricCard icon={Database} label="Knowledge Objects" value={metrics.knowledgeObjects} />
          <MetricCard icon={Sparkles} label="Claims" value={metrics.claims} />
          <MetricCard icon={BookOpen} label="Entities" value={metrics.entities} />
          <MetricCard icon={Network} label="Relations" value={metrics.relations} />
          <MetricCard icon={Sparkles} label="Avg claims/source" value={metrics.avgClaimsPerSource} />
        </div>
      )}

      <div className="card mb-6 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-ink-100">Normalization (1C.2)</h2>
          <span className="text-xs text-ink-400">status: {normStatus}</span>
        </div>

        {normMetrics ? (
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard icon={GitMerge} label="Merged Claims" value={normMetrics.mergedClaims} />
            <MetricCard icon={Tags} label="Canonical Entities" value={normMetrics.canonicalEntities} />
            <MetricCard icon={Tags} label="Aliases" value={normMetrics.aliases} />
            <MetricCard icon={AlertTriangle} label="Contradictions" value={normMetrics.contradictions} />
            <MetricCard icon={Network} label="Graph nodes" value={normMetrics.graphNodes} />
            <MetricCard icon={Network} label="Graph edges" value={normMetrics.graphEdges} />
            <MetricCard icon={Database} label="Duplicate KO pairs" value={normMetrics.duplicateKnowledge} />
          </div>
        ) : (
          <p className="mb-4 text-xs text-ink-400">Normalization ещё не выполнялась.</p>
        )}

        {validation && (
          <div
            className={`mb-4 rounded p-3 text-xs ${validation.valid ? "bg-emerald-500/10 text-emerald-300" : "bg-amber-500/10 text-amber-300"}`}
          >
            Validation: {validation.valid ? "OK" : "Issues"} — {validation.warnings.length} warnings,{" "}
            {validation.errors.length} errors
          </div>
        )}

        {graph && (
          <div className="mb-4 text-xs text-ink-400">
            Graph: {graph.nodes.slice(0, 5).map((n) => `${n.kind}:${n.label.slice(0, 24)}`).join(" · ")}
            {graph.nodes.length > 5 ? "…" : ""}
          </div>
        )}

        <button
          type="button"
          className="btn-secondary inline-flex items-center gap-2 text-sm"
          disabled={runningNorm}
          onClick={() => void handleRunNorm()}
        >
          {runningNorm ? <Loader2 className="h-4 w-4 animate-spin" /> : <GitMerge className="h-4 w-4" />}
          Запустить normalization
        </button>
      </div>

      <div className="mb-4">
        <button
          type="button"
          className="btn-primary inline-flex items-center gap-2 text-sm"
          disabled={running}
          onClick={() => void handleRun()}
        >
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Database className="h-4 w-4" />}
          Запустить extraction
        </button>
      </div>

      <div className="space-y-3">
        {items.map((item) => (
          <ObjectCard key={item.id} item={item} projectId={id!} />
        ))}
        {!items.length && (
          <div className="card p-6 text-sm text-ink-400">
            Knowledge Objects пока нет. Сначала выполните verification verified sources.
          </div>
        )}
      </div>
    </div>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: number;
}) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 text-xs text-ink-400">
        <Icon className="h-3 w-3" /> {label}
      </div>
      <div className="mt-1 text-2xl font-bold text-ink-100">{value}</div>
    </div>
  );
}
