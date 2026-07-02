import { useCallback, useEffect, useState, type ComponentType, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Brain, TrendingDown, TrendingUp } from "lucide-react";
import { PageHeader, Spinner } from "../../components/common";
import {
  apiError,
  getV2ContinuousLearning,
  getV2ContinuousLearningDashboards,
  getV2KnowledgeBase,
  type ContinuousLearningDashboards,
  type ContinuousLearningOverview,
} from "../../lib/generate-v2-api";

export default function V2ContinuousLearning() {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<ContinuousLearningOverview | null>(null);
  const [dashboards, setDashboards] = useState<ContinuousLearningDashboards | null>(null);
  const [kbCount, setKbCount] = useState(0);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [o, d, kb] = await Promise.all([
      getV2ContinuousLearning(),
      getV2ContinuousLearningDashboards(),
      getV2KnowledgeBase(),
    ]);
    setOverview(o);
    setDashboards(d);
    setKbCount(kb.count);
  }, []);

  useEffect(() => {
    load()
      .catch((e) => setError(apiError(e)))
      .finally(() => setLoading(false));
  }, [load]);

  if (loading && !overview) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-ink-400">
        <Spinner className="h-8 w-8" />
        <p className="text-sm">Continuous Learning…</p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Continuous Learning"
        subtitle="Phase 5A — post-generation metrics, knowledge base, A/B experiments, rankings"
        action={
          <Link to="/generate/v2" className="text-sm text-brand-300 hover:underline">
            ← V2 Home
          </Link>
        }
      />

      {error && <div className="card mb-4 border-red-500/30 p-4 text-sm text-red-400">{error}</div>}

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Brain} label="Generations logged" value={String(overview?.recordsTotal ?? 0)} />
        <StatCard icon={BookOpen} label="Knowledge Base" value={String(kbCount)} />
        <StatCard icon={TrendingUp} label="Avg quality" value={overview?.avgQuality != null ? String(overview.avgQuality) : "—"} />
        <StatCard icon={TrendingDown} label="Avg cost" value={overview ? `$${overview.avgCostUsd}` : "—"} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Prompt Ranking (automatic)">
          {(dashboards?.promptRanking ?? []).slice(0, 8).map((r) => (
            <Row key={r.id} left={r.label} right={`${r.score} · n=${r.samples}`} />
          ))}
        </Panel>
        <Panel title="Model Ranking">
          {(dashboards?.modelRanking ?? []).slice(0, 8).map((r) => (
            <Row key={r.id} left={r.label} right={`${r.score} · $${r.avgCostUsd}`} />
          ))}
        </Panel>
        <Panel title="Quality Trend">
          {(dashboards?.qualityTrend ?? []).slice(-7).map((p) => (
            <Row key={p.date} left={p.date} right={`${p.value} (${p.count})`} />
          ))}
        </Panel>
        <Panel title="Cost Trend">
          {(dashboards?.costTrend ?? []).slice(-7).map((p) => (
            <Row key={p.date} left={p.date} right={`$${p.value} (${p.count})`} />
          ))}
        </Panel>
        <Panel title="Topic Statistics">
          {(dashboards?.topicStatistics ?? []).slice(0, 6).map((t) => (
            <Row key={t.topic} left={t.topic.slice(0, 40)} right={`${t.generations} gen · q=${t.avgQuality ?? "—"}`} />
          ))}
        </Panel>
        <Panel title="Regression Dashboard">
          <Row left="Quality delta" right={String(dashboards?.regression.regressionDeltaQuality ?? "—")} />
          <Row left="Cost delta" right={String(dashboards?.regression.regressionDeltaCost ?? "—")} />
          <Row left="Records" right={String(dashboards?.regression.recordsTotal ?? 0)} />
        </Panel>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value }: { icon: ComponentType<{ className?: string }>; label: string; value: string }) {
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

function Row({ left, right }: { left: string; right: string }) {
  return (
    <div className="flex justify-between border-t border-ink-800/40 py-2 text-sm first:border-0">
      <span className="truncate text-ink-300">{left}</span>
      <span className="ml-2 shrink-0 text-ink-400">{right}</span>
    </div>
  );
}
