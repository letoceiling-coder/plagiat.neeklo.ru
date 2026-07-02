import { useCallback, useEffect, useState, type ComponentType } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  FileStack,
  Loader2,
  Target,
} from "lucide-react";
import { PageHeader, Spinner } from "../../components/common";
import {
  apiError,
  getV2EvidencePackDetail,
  getV2EvidencePacks,
  runV2EvidencePacksBuild,
  type EvidencePackItem,
  type EvidencePackStats,
  type EvidencePackV2,
} from "../../lib/generate-v2-api";

function PackCard({ item, projectId }: { item: EvidencePackItem; projectId: string }) {
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<EvidencePackV2 | null>(null);
  const [loading, setLoading] = useState(false);

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (next && !detail && !loading) {
      setLoading(true);
      try {
        const data = await getV2EvidencePackDetail(projectId, item.id);
        setDetail(data.pack);
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <div className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="rounded bg-white/10 px-2 py-0.5 text-xs uppercase text-brand-300">{item.packType}</span>
          <h3 className="mt-2 text-sm font-semibold text-ink-100">{item.packKey}</h3>
          <p className="mt-1 text-xs text-ink-400">{item.summary}</p>
        </div>
        <div className="text-right text-xs">
          <div className="text-ink-300">conf {item.confidence.toFixed(2)}</div>
          <div className="text-ink-400">cov {(item.coverage * 100).toFixed(0)}%</div>
          <div className="text-ink-500">rank {item.rankedScore.toFixed(2)}</div>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-2 text-xs text-ink-400">
        <span>claims {item.claimCount}</span>
        <span>evidence {item.evidenceCount}</span>
        <span>citations {item.citationCount}</span>
      </div>
      <button type="button" className="btn-secondary mt-3 text-xs" onClick={() => void toggle()}>
        {open ? <ChevronUp className="inline h-3 w-3" /> : <ChevronDown className="inline h-3 w-3" />} Details
      </button>
      {open && detail && (
        <div className="mt-3 space-y-2 border-t border-white/5 pt-3 text-xs text-ink-300">
          <div className="font-semibold text-ink-400">Claims</div>
          {detail.claims.slice(0, 4).map((c) => (
            <div key={c.id}>• {c.text.slice(0, 120)}…</div>
          ))}
          <div className="font-semibold text-ink-400">Citations</div>
          {detail.citations.map((c) => (
            <div key={c.sourceId}>{c.label} — {c.title.slice(0, 60)}</div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function V2EvidencePacks() {
  const { id } = useParams<{ id: string }>();
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [items, setItems] = useState<EvidencePackItem[]>([]);
  const [stats, setStats] = useState<EvidencePackStats | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!id) return;
    const data = await getV2EvidencePacks(id);
    setItems(data.items);
    setStats(data.stats);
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
      const data = await runV2EvidencePacksBuild(id);
      setItems(data.items);
      setStats(data.stats);
    } catch (e) {
      setError(apiError(e));
    } finally {
      setRunning(false);
    }
  };

  if (loading && !items.length) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-ink-400">
        <Spinner className="h-8 w-8" />
        <p className="text-sm">Evidence Packs…</p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Evidence Packs"
        subtitle="Topic / Chapter / Source packs from Knowledge Graph (1C.3)"
        action={
          id ? (
            <div className="flex gap-3 text-sm">
              <Link to={`/generate/v2/${id}/knowledge`} className="text-brand-300 hover:underline">
                ← Knowledge
              </Link>
              <Link to={`/generate/v2/${id}/research/readiness`} className="text-brand-300 hover:underline">
                Research Readiness →
              </Link>
            </div>
          ) : undefined
        }
      />

      {error && <div className="card mb-4 border-red-500/30 p-4 text-sm text-red-400">{error}</div>}

      {stats && (
        <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard icon={FileStack} label="Evidence Packs" value={stats.packCount} />
          <MetricCard icon={Target} label="Coverage" value={Math.round(stats.coverage * 100)} suffix="%" />
          <MetricCard icon={BookOpen} label="Avg Confidence" value={Math.round(stats.avgConfidence * 100)} suffix="%" />
          <MetricCard icon={Target} label="Completeness" value={Math.round(stats.knowledgeCompleteness * 100)} suffix="%" />
        </div>
      )}

      {stats && stats.missingKnowledge.length > 0 && (
        <div className="card mb-6 p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-300">
            <AlertTriangle className="h-4 w-4" /> Missing Knowledge ({stats.missingKnowledge.length})
          </div>
          <ul className="space-y-1 text-xs text-ink-300">
            {stats.missingKnowledge.slice(0, 8).map((m) => (
              <li key={`${m.kind}-${m.label.slice(0, 30)}`}>
                [{m.kind}] {m.label.slice(0, 80)} — {m.reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mb-4">
        <button type="button" className="btn-primary inline-flex items-center gap-2 text-sm" disabled={running} onClick={() => void handleRun()}>
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileStack className="h-4 w-4" />}
          Построить Evidence Packs
        </button>
      </div>

      <div className="space-y-3">
        {items.map((item) => (
          <PackCard key={item.id} item={item} projectId={id!} />
        ))}
        {!items.length && <div className="card p-6 text-sm text-ink-400">Packs не построены. Сначала Knowledge Graph.</div>}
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
