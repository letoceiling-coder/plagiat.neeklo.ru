import { useEffect, useState } from "react";

import { Link, useNavigate, useParams } from "react-router-dom";

import { CheckCircle2, Loader2, ExternalLink, Pencil, Save } from "lucide-react";

import {

  apiError,

  confirmPlan,

  getPlan,

  savePlan,

  trackGenProject,

} from "../../lib/generate-api";



interface OutlineChapter {

  number: number;

  title: string;

  sections: Array<{ number: string; title: string }>;

  summaryTitle: string;

}



interface Outline {

  introduction?: { title: string };

  chapters?: OutlineChapter[];

  conclusion?: { title: string };

  bibliography?: { title: string; minSources?: number };

}



export default function PlanReview() {

  const { id } = useParams<{ id: string }>();

  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);

  const [confirming, setConfirming] = useState(false);

  const [saving, setSaving] = useState(false);

  const [editing, setEditing] = useState(false);

  const [error, setError] = useState("");

  const [topic, setTopic] = useState("");

  const [status, setStatus] = useState("");

  const [progress, setProgress] = useState(0);

  const [minSources, setMinSources] = useState(40);
  const [hardMinSources, setHardMinSources] = useState(8);

  const [outline, setOutline] = useState<Outline | null>(null);

  const [sources, setSources] = useState<

    Array<{ id: string; title: string; authors: string[]; year: number | null; url: string | null; provider: string }>

  >([]);



  useEffect(() => {

    if (!id) return;

    trackGenProject(id);

    let timer: ReturnType<typeof setInterval>;



    async function poll() {

      try {

        const data = await getPlan(id!);

        setTopic(data.topic);

        setStatus(data.status);

        setProgress(data.progress);

        if (data.minSources) setMinSources(data.minSources);
        if (data.hardMinSources) setHardMinSources(data.hardMinSources);

        if (data.outline && !editing) setOutline(data.outline as Outline);

        setSources(data.sources);

        if (data.status === "plan_ready" || data.status === "error") {

          clearInterval(timer);

          setLoading(false);

        }

      } catch (e) {

        setError(apiError(e));

        setLoading(false);

        clearInterval(timer);

      }

    }



    poll();

    timer = setInterval(poll, 2500);

    return () => clearInterval(timer);

  }, [id, editing]);



  function updateChapterTitle(chIdx: number, title: string) {

    if (!outline?.chapters) return;

    const chapters = [...outline.chapters];

    chapters[chIdx] = { ...chapters[chIdx], title };

    setOutline({ ...outline, chapters });

  }



  function updateSectionTitle(chIdx: number, secIdx: number, title: string) {

    if (!outline?.chapters) return;

    const chapters = [...outline.chapters];

    const sections = [...chapters[chIdx].sections];

    sections[secIdx] = { ...sections[secIdx], title };

    chapters[chIdx] = { ...chapters[chIdx], sections };

    setOutline({ ...outline, chapters });

  }



  async function onSave() {

    if (!id || !outline) return;

    setSaving(true);

    setError("");

    try {

      await savePlan(id, outline);

      setEditing(false);

    } catch (e) {

      setError(apiError(e));

    } finally {

      setSaving(false);

    }

  }



  async function onConfirm() {

    if (!id || !outline) return;

    setConfirming(true);

    setError("");

    try {

      await savePlan(id, outline);

      await confirmPlan(id);

      navigate(`/generate/${id}/progress`);

    } catch (e) {

      setError(apiError(e));

    } finally {

      setConfirming(false);

    }

  }



  const enoughSources = sources.length >= hardMinSources;
  const belowTargetSources = sources.length < minSources;



  if (loading) {

    return (

      <div className="flex flex-col items-center justify-center py-24 text-gray-600">

        <Loader2 className="mb-4 h-10 w-10 animate-spin text-orange-500" />

        <p className="font-medium">Поиск источников и построение плана…</p>

        <p className="mt-2 text-sm text-gray-400">{progress}% · {status}</p>

      </div>

    );

  }



  if (status === "error") {

    return (

      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">

        <p className="text-red-700">Ошибка генерации плана</p>

        <Link to="/generate" className="mt-4 inline-block text-orange-600 underline">

          Начать заново

        </Link>

      </div>

    );

  }



  return (

    <div className="space-y-8">

      <div className="flex flex-wrap items-start justify-between gap-4">

        <div>

          <h1 className="text-2xl font-bold">План работы</h1>

          <p className="mt-1 text-gray-600">«{topic}»</p>

        </div>

        <button

          type="button"

          onClick={() => setEditing((v) => !v)}

          className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-4 py-2 text-sm hover:bg-gray-50"

        >

          <Pencil className="h-4 w-4" />

          {editing ? "Просмотр" : "Редактировать"}

        </button>

      </div>



      <div className="grid gap-6 lg:grid-cols-2">

        <section className="rounded-xl border border-gray-100 bg-white p-5">

          <h2 className="mb-4 font-semibold">Структура ВКР</h2>

          <div className="space-y-3 text-sm">

            {editing ? (

              <input

                className="w-full rounded-lg border border-gray-200 px-3 py-2"

                value={outline?.introduction?.title ?? "Введение"}

                onChange={(e) =>

                  setOutline({ ...outline!, introduction: { title: e.target.value } })

                }

              />

            ) : (

              <p className="font-medium">{outline?.introduction?.title ?? "Введение"}</p>

            )}



            {outline?.chapters?.map((ch, chIdx) => (

              <div key={ch.number} className="border-l-2 border-orange-200 pl-3">

                {editing ? (

                  <input

                    className="mb-2 w-full rounded-lg border border-gray-200 px-3 py-2 font-medium"

                    value={ch.title}

                    onChange={(e) => updateChapterTitle(chIdx, e.target.value)}

                  />

                ) : (

                  <p className="font-medium">{ch.title}</p>

                )}

                <ul className="mt-1 space-y-1 text-gray-600">

                  {ch.sections?.map((s, secIdx) => (

                    <li key={s.number}>

                      {editing ? (

                        <div className="flex gap-2">

                          <span className="shrink-0 pt-2 text-orange-600">{s.number}</span>

                          <input

                            className="w-full rounded-lg border border-gray-200 px-2 py-1.5"

                            value={s.title}

                            onChange={(e) => updateSectionTitle(chIdx, secIdx, e.target.value)}

                          />

                        </div>

                      ) : (

                        <>

                          {s.number} {s.title}

                        </>

                      )}

                    </li>

                  ))}

                  <li className="italic text-gray-500">{ch.summaryTitle}</li>

                </ul>

              </div>

            ))}



            {editing ? (

              <>

                <input

                  className="w-full rounded-lg border border-gray-200 px-3 py-2"

                  value={outline?.conclusion?.title ?? "Заключение"}

                  onChange={(e) =>

                    setOutline({ ...outline!, conclusion: { title: e.target.value } })

                  }

                />

                <input

                  className="w-full rounded-lg border border-gray-200 px-3 py-2"

                  value={outline?.bibliography?.title ?? "Список литературы"}

                  onChange={(e) =>

                    setOutline({ ...outline!, bibliography: { title: e.target.value } })

                  }

                />

              </>

            ) : (

              <>

                <p className="font-medium">{outline?.conclusion?.title ?? "Заключение"}</p>

                <p className="font-medium">{outline?.bibliography?.title ?? "Список литературы"}</p>

              </>

            )}

          </div>



          {editing && (

            <button

              type="button"

              onClick={onSave}

              disabled={saving}

              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-gray-800 px-4 py-2 text-sm text-white hover:bg-gray-900 disabled:opacity-50"

            >

              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}

              Сохранить изменения

            </button>

          )}

        </section>



        <section className="rounded-xl border border-gray-100 bg-white p-5">

          <h2 className="mb-2 font-semibold">

            Проверенные источники ({sources.length} / {minSources})

          </h2>

          <p className="mb-4 text-xs text-gray-500">2023–2026 · только verified</p>

          {!enoughSources && (

            <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">

              Для генерации нужно минимум {hardMinSources} проверенных источников. Сейчас {sources.length}.

            </p>

          )}

          {enoughSources && belowTargetSources && (

            <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">

              Найдено {sources.length} проверенных источников. Цель для сильной ВКР - {minSources}, но генерацию уже можно продолжить.

            </p>

          )}

          {false && !enoughSources && (

            <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">

              Для генерации нужно минимум {minSources} источников. Сейчас {sources.length}.

            </p>

          )}

          <ul className="max-h-96 space-y-2 overflow-y-auto text-sm">

            {sources.map((s, i) => (

              <li key={s.id} className="rounded-lg bg-gray-50 p-2">

                <span className="text-orange-600">{i + 1}.</span>{" "}

                {s.authors?.length ? `${s.authors.join(", ")}. ` : ""}

                {s.title}

                {s.year ? ` (${s.year})` : ""}

                <span className="ml-1 text-xs text-gray-400">[{s.provider}]</span>

                {s.url && (

                  <a

                    href={s.url}

                    target="_blank"

                    rel="noreferrer"

                    className="ml-1 inline text-orange-500"

                  >

                    <ExternalLink className="inline h-3 w-3" />

                  </a>

                )}

              </li>

            ))}

          </ul>

        </section>

      </div>



      {error && <p className="text-sm text-red-600">{error}</p>}



      <div className="flex flex-wrap gap-3">

        <button

          type="button"

          onClick={onConfirm}

          disabled={confirming || !enoughSources}

          className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-6 py-3 font-semibold text-white hover:bg-orange-600 disabled:opacity-50"

        >

          {confirming ? <Loader2 className="h-5 w-5 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />}

          Подтвердить и генерировать текст

        </button>

        <Link to="/generate" className="rounded-xl border border-gray-200 px-6 py-3 text-gray-600 hover:bg-gray-50">

          Другая тема

        </Link>

      </div>

    </div>

  );

}

