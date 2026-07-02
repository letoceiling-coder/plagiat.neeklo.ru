import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Pin,
  ShieldCheck,
  Star,
  XCircle,
} from "lucide-react";
import { PageHeader, Spinner } from "../../components/common";
import {
  apiError,
  getV2SourcesVerification,
  patchV2SourceFlags,
  runV2SourcesVerification,
  type VerifiedSourceItem,
  type VerificationReport,
} from "../../lib/generate-v2-api";

function scoreColor(score: number): string {
  if (score >= 70) return "text-emerald-300";
  if (score >= 50) return "text-brand-300";
  if (score >= 40) return "text-amber-300";
  return "text-red-400";
}

function statusBadge(status: string) {
  if (status === "verified")
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-300">
        <CheckCircle2 className="h-3 w-3" /> verified
      </span>
    );
  if (status === "rejected")
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2 py-0.5 text-xs text-red-400">
        <XCircle className="h-3 w-3" /> rejected
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-xs text-ink-400">
      <Loader2 className="h-3 w-3 animate-spin" /> pending
    </span>
  );
}

function SourceRow({
  item,
  onFlagChange,
}: {
  item: VerifiedSourceItem;
  onFlagChange: (id: string, flags: Partial<Pick<VerifiedSourceItem, "userExcluded" | "userPinned" | "userMandatory">>) => void;
}) {
  const v = item.verificationV2;
  const finalScore = v?.sourceScore ?? 0;
  const [expanded, setExpanded] = useState(false);

  return (
    <div className={`card p-4 ${item.userExcluded ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {statusBadge(item.verification)}
            {item.userPinned && (
              <span className="inline-flex items-center gap-1 text-xs text-brand-300">
                <Pin className="h-3 w-3" /> закреплён
              </span>
            )}
            {item.userMandatory && (
              <span className="inline-flex items-center gap-1 text-xs text-amber-300">
                <Star className="h-3 w-3" /> обязательный
              </span>
            )}
            {item.userExcluded && (
              <span className="inline-flex items-center gap-1 text-xs text-ink-500">
                <Ban className="h-3 w-3" /> исключён
              </span>
            )}
          </div>
          <h3 className="mt-2 text-sm font-semibold text-ink-100">{item.title}</h3>
          <p className="mt-1 text-xs text-ink-400">
            {item.authors.join(", ") || "—"} · {item.year ?? "б.г."} · {item.provider}
          </p>
        </div>
        <div className="text-right">
          <div className="text-xs text-ink-400">Final Source Score</div>
          <div className={`text-2xl font-bold ${scoreColor(finalScore)}`}>{finalScore}</div>
          {v && (
            <div className="text-xs text-ink-500">verification {v.verificationScore}</div>
          )}
        </div>
      </div>

      {v?.warnings?.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {v.warnings.map((w) => (
            <span
              key={w}
              className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-2 py-1 text-xs text-amber-300"
            >
              <AlertTriangle className="h-3 w-3" /> {w}
            </span>
          ))}
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className={`btn-secondary text-xs ${item.userExcluded ? "ring-1 ring-red-400/50" : ""}`}
          onClick={() => onFlagChange(item.id, { userExcluded: !item.userExcluded })}
        >
          <Ban className="mr-1 inline h-3 w-3" />
          {item.userExcluded ? "Вернуть" : "Исключить"}
        </button>
        <button
          type="button"
          className={`btn-secondary text-xs ${item.userPinned ? "ring-1 ring-brand-400/50" : ""}`}
          onClick={() => onFlagChange(item.id, { userPinned: !item.userPinned })}
        >
          <Pin className="mr-1 inline h-3 w-3" />
          {item.userPinned ? "Открепить" : "Закрепить"}
        </button>
        <button
          type="button"
          className={`btn-secondary text-xs ${item.userMandatory ? "ring-1 ring-amber-400/50" : ""}`}
          onClick={() => onFlagChange(item.id, { userMandatory: !item.userMandatory })}
        >
          <Star className="mr-1 inline h-3 w-3" />
          {item.userMandatory ? "Не обязательный" : "Обязательный"}
        </button>
        {item.url && (
          <a
            href={item.url}
            target="_blank"
            rel="noreferrer"
            className="btn-secondary inline-flex items-center gap-1 text-xs"
          >
            <ExternalLink className="h-3 w-3" /> Открыть
          </a>
        )}
        <button type="button" className="btn-secondary text-xs" onClick={() => setExpanded((e) => !e)}>
          {expanded ? "Скрыть детали" : "Причины оценки"}
        </button>
      </div>

      {expanded && v && (
        <div className="mt-4 grid gap-4 border-t border-white/5 pt-4 md:grid-cols-2">
          <div>
            <div className="mb-2 text-xs font-semibold uppercase text-ink-400">Explainability</div>
            <ul className="space-y-1 text-xs text-ink-300">
              {v.explainability.map((line) => (
                <li key={line}>• {line}</li>
              ))}
            </ul>
          </div>
          <div>
            <div className="mb-2 text-xs font-semibold uppercase text-ink-400">Score breakdown</div>
            <div className="grid grid-cols-2 gap-1 text-xs text-ink-300">
              {Object.entries(v.scoreBreakdown).map(([k, val]) => (
                <div key={k} className="flex justify-between rounded bg-white/5 px-2 py-1">
                  <span>{k}</span>
                  <span className={scoreColor(val as number)}>{val as number}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 space-y-1 text-xs text-ink-400">
              <div>DOI confidence: {(v.doiConfidence * 100).toFixed(0)}%</div>
              <div>Язык: {v.language} · Страна: {v.country ?? "—"}</div>
              <div>Journal tier: {v.journalQuality.tier} ({v.journalScore})</div>
              <div>Citations: {v.citationCount ?? "—"}</div>
              {v.retracted && <div className="text-red-400">Retracted: {v.retractionSource}</div>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function V2SourcesVerification() {
  const { id } = useParams<{ id: string }>();
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<"pending" | "verifying" | "ready">("pending");
  const [items, setItems] = useState<VerifiedSourceItem[]>([]);
  const [report, setReport] = useState<VerificationReport | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!id) return;
    const data = await getV2SourcesVerification(id);
    setStatus(data.status);
    setItems(data.items);
    setReport(data.report);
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
      if (status === "verifying" || status === "pending") void tick();
    }, 2500);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [id, load, status]);

  const handleFlagChange = async (
    sourceId: string,
    flags: Partial<Pick<VerifiedSourceItem, "userExcluded" | "userPinned" | "userMandatory">>
  ) => {
    if (!id) return;
    try {
      const { item } = await patchV2SourceFlags(id, sourceId, flags);
      setItems((prev) => prev.map((s) => (s.id === sourceId ? item : s)));
    } catch (e) {
      setError(apiError(e));
    }
  };

  const handleRunVerification = async () => {
    if (!id) return;
    setRunning(true);
    setError("");
    try {
      const data = await runV2SourcesVerification(id);
      setStatus(data.status);
      setItems(data.items);
      setReport(data.report);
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
        <p className="text-sm">Загрузка верификации…</p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Верификация источников"
        subtitle="DOI, ISBN, ISSN, publisher, journal, author, retraction, composite score"
        action={
          id ? (
            <div className="flex gap-3 text-sm">
              <Link to={`/generate/v2/${id}/knowledge`} className="text-brand-300 hover:underline">
                Knowledge →
              </Link>
              <Link to={`/generate/v2/${id}/sources`} className="text-ink-400 hover:underline">
                ← Discovery
              </Link>
              <Link to={`/generate/v2/${id}/research`} className="text-ink-400 hover:underline">
                Research
              </Link>
            </div>
          ) : undefined
        }
      />

      {(status === "verifying" || status === "pending") && (
        <div className="card mb-4 flex items-center gap-2 p-4 text-sm text-ink-300">
          <Loader2 className="h-4 w-4 animate-spin" /> Проверка источников выполняется…
        </div>
      )}

      {error && <div className="card mb-4 border-red-500/30 p-4 text-sm text-red-400">{error}</div>}

      {report && (
        <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="card p-4">
            <div className="text-xs text-ink-400">Подтверждено</div>
            <div className="text-2xl font-bold text-emerald-300">
              {report.verified}/{report.total}
            </div>
          </div>
          <div className="card p-4">
            <div className="text-xs text-ink-400">Отклонено</div>
            <div className="text-2xl font-bold text-red-400">{report.rejected}</div>
          </div>
          <div className="card p-4">
            <div className="text-xs text-ink-400">Success rate</div>
            <div className="text-2xl font-bold">{Math.round(report.successRate * 100)}%</div>
          </div>
          <div className="card p-4">
            <div className="text-xs text-ink-400">Avg source score</div>
            <div className={`text-2xl font-bold ${scoreColor(report.avgSourceScore)}`}>{report.avgSourceScore}</div>
          </div>
          <div className="card p-4">
            <div className="text-xs text-ink-400">Avg verify time</div>
            <div className="text-2xl font-bold">{report.avgVerificationMs}ms</div>
          </div>
        </div>
      )}

      <div className="mb-4 flex items-center gap-3">
        <button
          type="button"
          className="btn-primary inline-flex items-center gap-2 text-sm"
          disabled={running}
          onClick={() => void handleRunVerification()}
        >
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
          Запустить верификацию
        </button>
      </div>

      <div className="space-y-3">
        {items.map((item) => (
          <SourceRow key={item.id} item={item} onFlagChange={handleFlagChange} />
        ))}
        {!items.length && (
          <div className="card p-6 text-sm text-ink-400">Нет источников для верификации. Сначала выполните discovery.</div>
        )}
      </div>
    </div>
  );
}
