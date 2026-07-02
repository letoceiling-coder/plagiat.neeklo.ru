import { useCallback, useEffect, useState } from "react";

import { Link } from "react-router-dom";

import { Clock, Download, Eye, FileText, Loader2 } from "lucide-react";

import { getTrackedProjectIds, isInProgressStatus } from "../../lib/gen-project-store";
import {
  downloadUrl,
  getAllProjects,
  getProjects,
  previewUrl,
  type GenProjectListItem,
} from "../../lib/generate-api";

const STATUS_LABEL: Record<string, string> = {

  draft: "Черновик",

  researching: "Поиск источников",

  plan_ready: "План готов",

  confirmed: "Подтверждено",

  writing: "Генерация",

  fact_check: "Проверка фактов",

  ap_check: "Антиплагиат",

  exporting: "Сборка",

  done: "Готово",

  error: "Ошибка",

};



const POLL_MS = 12_000;



function fmtDate(iso: string) {

  return new Date(iso).toLocaleString("ru-RU", {

    day: "2-digit",

    month: "short",

    year: "numeric",

    hour: "2-digit",

    minute: "2-digit",

  });

}



export default function GenerationList({ all = false }: { all?: boolean }) {

  const [items, setItems] = useState<GenProjectListItem[]>([]);

  const [loading, setLoading] = useState(true);



  const refresh = useCallback(async () => {
    try {
      const next = all ? await getAllProjects() : await getProjects();
      setItems(next);
    } catch {
      /* не сбрасываем список при временной ошибке API */
    }
  }, [all]);



  useEffect(() => {

    refresh().finally(() => setLoading(false));

  }, [refresh]);



  useEffect(() => {
    const hasActive =
      items.some((p) => isInProgressStatus(p.status)) || (!all && getTrackedProjectIds().length > 0);
    if (!hasActive) return;
    const timer = setInterval(() => {
      void refresh();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [items, refresh]);



  const hasActive = items.some((p) => isInProgressStatus(p.status));



  return (

    <div className="space-y-6">

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h1 className="text-2xl font-bold">{all ? "Все работы" : "Мои работы"}</h1>

          <p className="mt-1 text-sm text-gray-500">

            {all ? "Сгенерированные ВКР всех пользователей и активные генерации" : "Сгенерированные ВКР и активные генерации"}

            {hasActive && (

              <span className="ml-2 inline-flex items-center gap-1 text-orange-600">

                <Loader2 className="h-3 w-3 animate-spin" />

                обновление каждые 12 с

              </span>

            )}

          </p>

        </div>

        <Link

          to="/generate"

          className="rounded-xl bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600"

        >

          Новая генерация

        </Link>

      </div>



      {loading && (

        <div className="flex justify-center py-12">

          <Loader2 className="h-8 w-8 animate-spin text-orange-500" />

        </div>

      )}



      {!loading && items.length === 0 && (

        <p className="rounded-xl border border-dashed border-gray-200 bg-white p-8 text-center text-gray-500">

          Пока нет работ.{" "}

          <Link to="/generate" className="text-orange-600 hover:underline">

            Создать первую

          </Link>

        </p>

      )}



      <ul className="space-y-3">

        {items.map((p) => {

          const inProgress = isInProgressStatus(p.status);

          return (

            <li

              key={p.id}

              className={`rounded-xl border bg-white p-4 shadow-sm ${

                inProgress ? "border-orange-200 bg-orange-50/30" : "border-gray-100"

              }`}

            >

              <div className="flex flex-wrap items-start justify-between gap-3">

                <div className="min-w-0 flex-1">

                  <Link

                    to={inProgress ? `/generate/${p.id}/progress` : `/generate/${p.id}/progress`}

                    className="font-medium text-gray-900 hover:text-orange-600"

                  >

                    «{p.topic}»

                  </Link>

                  <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-gray-500">

                    {inProgress && <Loader2 className="h-4 w-4 animate-spin text-orange-500" />}

                    <span>

                      {STATUS_LABEL[p.status] ?? p.status} · {p.progress}%

                      {p.scoreAp != null && ` · уникальность ${Math.round(p.scoreAp)}%`}

                    </span>

                  </p>

                  {inProgress && (

                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-orange-100">

                      <div

                        className="h-full rounded-full bg-orange-500 transition-all duration-500"

                        style={{ width: `${Math.max(p.progress, 3)}%` }}

                      />

                    </div>

                  )}

                  <p className="mt-2 flex flex-wrap items-center gap-3 text-xs text-gray-400">

                    <span>{fmtDate(p.createdAt)}</span>

                    {p.timing?.durationFormatted && (

                      <span className="inline-flex items-center gap-1">

                        <Clock className="h-3 w-3" />

                        {p.timing.durationFormatted}

                      </span>

                    )}

                    {p.usage && (

                      <span>

                        ≈ ${p.usage.totalCostUsd.toFixed(4)} · {p.usage.models?.join(", ")}

                      </span>

                    )}

                  </p>

                </div>

                <div className="flex flex-wrap gap-2">

                  {inProgress && (

                    <Link

                      to={`/generate/${p.id}/progress`}

                      className="inline-flex items-center gap-1 rounded-lg bg-orange-500 px-3 py-1.5 text-sm text-white hover:bg-orange-600"

                    >

                      <Loader2 className="h-4 w-4 animate-spin" />

                      Прогресс

                    </Link>

                  )}

                  {p.status === "plan_ready" && (

                    <Link

                      to={`/generate/${p.id}/plan`}

                      className="rounded-lg border border-orange-200 px-3 py-1.5 text-sm text-orange-700 hover:bg-orange-50"

                    >

                      План

                    </Link>

                  )}

                  {p.hasPreview !== false && p.status === "done" && (

                    <a

                      href={previewUrl(p.id)}

                      target="_blank"

                      rel="noreferrer"

                      className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm hover:bg-gray-50"

                    >

                      <Eye className="h-4 w-4" /> Просмотр

                    </a>

                  )}

                  {p.hasDocx && (

                    <a

                      href={downloadUrl(p.id, "docx")}

                      className="inline-flex items-center gap-1 rounded-lg bg-orange-500 px-3 py-1.5 text-sm text-white hover:bg-orange-600"

                    >

                      <FileText className="h-4 w-4" /> DOCX

                    </a>

                  )}

                  {p.hasPdf && (

                    <a

                      href={downloadUrl(p.id, "pdf")}

                      className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm hover:bg-gray-50"

                    >

                      <Download className="h-4 w-4" /> PDF

                    </a>

                  )}

                </div>

              </div>

            </li>

          );

        })}

      </ul>

    </div>

  );

}


