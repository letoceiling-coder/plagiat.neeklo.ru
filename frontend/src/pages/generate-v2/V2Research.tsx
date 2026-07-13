import { useEffect, useState, useCallback } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CheckCircle2, Loader2, Pencil, Save, ChevronDown, ChevronUp } from "lucide-react";
import { PageHeader, Spinner } from "../../components/common";
import {
  apiError,
  approveV2ResearchCard,
  getV2ProjectStatus,
  getV2ResearchCard,
  saveV2ResearchCard,
  type ResearchCardData,
} from "../../lib/generate-v2-api";

function Field({
  label,
  value,
  editing,
  onChange,
  multiline,
}: {
  label: string;
  value: string;
  editing: boolean;
  onChange: (v: string) => void;
  multiline?: boolean;
}) {
  return (
    <div>
      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-400">{label}</div>
      {editing ? (
        multiline ? (
          <textarea className="input w-full min-h-[72px] text-sm" value={value} onChange={(e) => onChange(e.target.value)} />
        ) : (
          <input className="input w-full text-sm" value={value} onChange={(e) => onChange(e.target.value)} />
        )
      ) : (
        <p className="text-sm text-ink-100 whitespace-pre-wrap">{value || "—"}</p>
      )}
    </div>
  );
}

function ListField({
  label,
  items,
  editing,
  onChange,
}: {
  label: string;
  items: string[];
  editing: boolean;
  onChange: (items: string[]) => void;
}) {
  const text = items.join("\n");
  return (
    <div>
      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-400">{label}</div>
      {editing ? (
        <textarea
          className="input w-full min-h-[80px] text-sm font-mono"
          value={text}
          onChange={(e) => onChange(e.target.value.split("\n").map((s) => s.trim()).filter(Boolean))}
        />
      ) : (
        <ul className="list-inside list-disc space-y-1 text-sm text-ink-100">
          {items.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function V2Research() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [cardStatus, setCardStatus] = useState<"building" | "ready" | "approved">("building");
  const [projectStatus, setProjectStatus] = useState("");
  const [progress, setProgress] = useState(0);
  const [card, setCard] = useState<ResearchCardData | null>(null);
  const [searchPlan, setSearchPlan] = useState<unknown>(null);
  const [graphsOpen, setGraphsOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!id) return;
    const [st, rc] = await Promise.all([getV2ProjectStatus(id), getV2ResearchCard(id)]);
    setProjectStatus(st.status);
    setProgress(st.progress);
    setCardStatus(rc.status);
    if (rc.card) setCard(rc.card);
    setSearchPlan(rc.searchPlan);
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
      if (cardStatus === "building" || projectStatus === "researching" || projectStatus === "draft") {
        void tick();
      }
    }, 2000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [id, load, cardStatus, projectStatus]);

  const patch = (p: Partial<ResearchCardData>) => {
    if (!card) return;
    setCard({ ...card, ...p });
  };

  const onSave = async () => {
    if (!id || !card) return;
    setSaving(true);
    setError("");
    try {
      await saveV2ResearchCard(id, card);
      setEditing(false);
      await load();
    } catch (e) {
      setError(apiError(e));
    } finally {
      setSaving(false);
    }
  };

  const onApprove = async () => {
    if (!id) return;
    setApproving(true);
    setError("");
    try {
      if (editing && card) await saveV2ResearchCard(id, card);
      await approveV2ResearchCard(id);
      navigate(`/generate/v2/${id}/plan`);
    } catch (e) {
      setError(apiError(e));
    } finally {
      setApproving(false);
    }
  };

  if (loading && !card) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-ink-400">
        <Spinner className="h-8 w-8" />
        <p className="text-sm">Формируем Research Card… {progress > 0 ? `${progress}%` : ""}</p>
      </div>
    );
  }

  const canEdit = cardStatus === "ready" && projectStatus === "plan_ready";
  const canApprove = canEdit && card !== null;

  return (
    <div>
      <PageHeader
        title="Research Card"
        subtitle={
          cardStatus === "building"
            ? "Исследование темы…"
            : cardStatus === "approved"
              ? "Карта подтверждена"
              : "Проверьте и подтвердите карту исследования"
        }
        action={
          <div className="flex gap-3">
            {id && (
              <Link to={`/generate/v2/${id}/sources`} className="text-sm text-brand-300 hover:underline">
                Источники →
              </Link>
            )}
            <Link to="/generate/v2" className="text-sm text-brand-300 hover:underline">
              ← Новая тема
            </Link>
          </div>
        }
      />

      {cardStatus === "building" && (
        <div className="card mb-6 flex items-center gap-3 p-4 text-sm text-ink-300">
          <Loader2 className="h-5 w-5 animate-spin text-brand-400" />
          Таксономия → Research Card → Ontology → Concept Graph → Search Plan…
        </div>
      )}

      {error && <div className="card mb-4 border-red-500/30 p-4 text-sm text-red-400">{error}</div>}

      {card && (
        <div className="space-y-6">
          <div className="card space-y-5 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="chip bg-brand-500/20 text-brand-200">{card.domain}</span>
                <span className="chip bg-white/5 text-ink-300">{card.researchType}</span>
                <span className="chip bg-white/5 text-ink-300">{card.experimentType}</span>
              </div>
              {canEdit && (
                <button
                  type="button"
                  className="btn-secondary text-sm"
                  onClick={() => (editing ? onSave() : setEditing(true))}
                  disabled={saving}
                >
                  {editing ? (
                    <span className="inline-flex items-center gap-1">
                      <Save className="h-4 w-4" /> {saving ? "Сохранение…" : "Сохранить"}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <Pencil className="h-4 w-4" /> Редактировать
                    </span>
                  )}
                </button>
              )}
            </div>

            <Field label="Предмет" value={card.subject} editing={editing} onChange={(v) => patch({ subject: v })} multiline />
            <Field label="Цель" value={card.goal} editing={editing} onChange={(v) => patch({ goal: v })} multiline />
            <ListField label="Задачи" items={card.tasks} editing={editing} onChange={(tasks) => patch({ tasks })} />
            <ListField label="Методы" items={card.methods} editing={editing} onChange={(methods) => patch({ methods })} />
            <ListField
              label="Исследовательские вопросы"
              items={card.researchQuestions}
              editing={editing}
              onChange={(researchQuestions) => patch({ researchQuestions })}
            />
            <Field label="Новизна" value={card.novelty} editing={editing} onChange={(v) => patch({ novelty: v })} multiline />
            <Field
              label="Практическая значимость"
              value={card.practicalValue}
              editing={editing}
              onChange={(v) => patch({ practicalValue: v })}
              multiline
            />
            <ListField label="Ключевые понятия" items={card.keyConcepts} editing={editing} onChange={(keyConcepts) => patch({ keyConcepts })} />
            <ListField label="Ключевые слова" items={card.keywords} editing={editing} onChange={(keywords) => patch({ keywords })} />
          </div>

          <button
            type="button"
            className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-ink-200"
            onClick={() => setGraphsOpen((o) => !o)}
          >
            Search Plan (без выполнения поиска)
            {graphsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          {graphsOpen && searchPlan != null ? (
            <pre className="card overflow-x-auto p-4 text-xs text-ink-300">
              {JSON.stringify(searchPlan, null, 2)}
            </pre>
          ) : null}

          {canApprove && (
            <button type="button" className="btn-primary w-full py-3" disabled={approving} onClick={onApprove}>
              {approving ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="h-5 w-5 animate-spin" /> Подтверждение…
                </span>
              ) : (
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5" /> Подтвердить Research Card → перейти к плану
                </span>
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
