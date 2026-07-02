import { useCallback, useEffect, useState, type ComponentType } from "react";
import { Link, useParams } from "react-router-dom";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Loader2,
  Target,
} from "lucide-react";
import { PageHeader, Spinner } from "../../components/common";
import {
  apiError,
  approveV2Plan,
  getV2Plan,
  runV2Planning,
  type ChapterPlanV2,
  type PlanningMetrics,
  type SectionPlanItem,
  type VkrOutlineV2,
} from "../../lib/generate-v2-api";

function SectionBlock({ sec }: { sec: SectionPlanItem }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded border border-white/5 p-3 text-xs">
      <button type="button" className="flex w-full items-center justify-between text-left" onClick={() => setOpen(!open)}>
        <span className="font-semibold text-ink-200">
          {sec.sectionNum} {sec.title.slice(0, 70)}
        </span>
        {open ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
      </button>
      {open && (
        <div className="mt-2 space-y-1 text-ink-400">
          <div>
            <span className="text-ink-500">Goal:</span> {sec.goal}
          </div>
          <div>
            <span className="text-ink-500">Scope:</span> {sec.scope}
          </div>
          <div>Claims: {sec.expectedClaims.length} · Packs: {sec.expectedEvidencePacks.join(", ") || "—"}</div>
          <div>Concepts: {sec.expectedConcepts.slice(0, 3).join(", ")}</div>
          <div>Conclusion: {sec.expectedConclusion.slice(0, 100)}</div>
        </div>
      )}
    </div>
  );
}

function ChapterCard({ plan }: { plan: ChapterPlanV2 }) {
  return (
    <div className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <span className="text-xs text-brand-300">Глава {plan.chapterNum}</span>
          <h3 className="mt-1 text-sm font-semibold text-ink-100">{plan.title}</h3>
          <p className="mt-1 text-xs text-ink-400">{plan.goal}</p>
        </div>
        <div className="text-right text-xs">
          <div className="text-ink-300">readiness {plan.readinessScore}%</div>
          <div className="text-ink-500">pack {plan.evidencePackKey ?? "—"}</div>
        </div>
      </div>
      <div className="mt-3 space-y-2">
        {plan.sections.map((s) => (
          <SectionBlock key={s.sectionNum} sec={s} />
        ))}
      </div>
    </div>
  );
}

export default function V2Plan() {
  const { id } = useParams<{ id: string }>();
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [metrics, setMetrics] = useState<PlanningMetrics | null>(null);
  const [outline, setOutline] = useState<VkrOutlineV2 | null>(null);
  const [chapterPlans, setChapterPlans] = useState<ChapterPlanV2[]>([]);
  const [status, setStatus] = useState("pending");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!id) return;
    const data = await getV2Plan(id);
    setStatus(data.status);
    setMetrics(data.metrics);
    setOutline(data.outline);
    setChapterPlans(data.chapterPlans);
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
      const data = await runV2Planning(id);
      setMetrics(data.metrics);
      setOutline(data.plan.outline);
      setChapterPlans(data.plan.chapterPlans);
      setStatus(data.plan.status);
    } catch (e) {
      setError(apiError(e));
    } finally {
      setRunning(false);
    }
  };

  const handleApprove = async () => {
    if (!id) return;
    setRunning(true);
    try {
      await approveV2Plan(id);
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
        <p className="text-sm">Planning Layer…</p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="План ВКР (v2)"
        subtitle="Phase 2A — Outline, Chapter & Section plans from Research + Knowledge + Evidence"
        action={
          id ? (
            <div className="flex gap-3 text-sm">
              <Link to={`/generate/v2/${id}/research/readiness`} className="text-brand-300 hover:underline">
                ← Readiness
              </Link>
              <Link to={`/generate/v2/${id}/writing`} className="text-brand-300 hover:underline">
                Writing Prep →
              </Link>
            </div>
          ) : undefined
        }
      />

      {error && <div className="card mb-4 border-red-500/30 p-4 text-sm text-red-400">{error}</div>}

      {metrics && (
        <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard icon={Target} label="Outline Score" value={metrics.outlineScore} />
          <MetricCard icon={ClipboardList} label="Chapter Plans" value={metrics.chapterPlans} />
          <MetricCard icon={BookOpen} label="Section Plans" value={metrics.sectionPlans} />
          <MetricCard icon={CheckCircle2} label="Chapter Readiness" value={metrics.chapterReadinessAvg} suffix="%" />
        </div>
      )}

      {outline && (
        <div className="card mb-6 p-4 text-sm">
          <div className="mb-2 font-semibold text-ink-200">Outline v{outline.version}</div>
          <div className="text-xs text-ink-400">Status: {status}</div>
          <ul className="mt-2 space-y-1 text-xs text-ink-300">
            <li>{outline.introduction.title}</li>
            {outline.chapters.map((ch) => (
              <li key={ch.number}>
                {ch.title}
                <ul className="ml-4 text-ink-500">
                  {ch.sections.map((s) => (
                    <li key={s.number}>
                      {s.number} {s.title.slice(0, 80)}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
            <li>{outline.conclusion.title}</li>
          </ul>
        </div>
      )}

      <div className="mb-6 flex flex-wrap gap-3">
        <button type="button" className="btn-primary inline-flex items-center gap-2 text-sm" disabled={running} onClick={() => void handleRun()}>
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <ClipboardList className="h-4 w-4" />}
          Построить план
        </button>
        {status === "ready" && (
          <button type="button" className="btn-secondary text-sm" disabled={running} onClick={() => void handleApprove()}>
            Утвердить outline
          </button>
        )}
      </div>

      <div className="space-y-4">
        {chapterPlans.map((plan) => (
          <ChapterCard key={plan.chapterNum} plan={plan} />
        ))}
        {!chapterPlans.length && (
          <div className="card p-6 text-sm text-ink-400">Chapter plans не построены. Запустите planning после Research Readiness.</div>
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
