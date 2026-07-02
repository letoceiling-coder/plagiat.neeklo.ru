import { useEffect, useState } from "react";

import { Link, useParams } from "react-router-dom";

import { Download, Eye, FileText, Loader2 } from "lucide-react";

import { downloadUrl, adoptProject, getProject, previewUrl, trackGenProject, type GenProject } from "../../lib/generate-api";



const STEPS = [

  { key: "confirmed", label: "Подтверждение" },

  { key: "writing", label: "Генерация текста" },

  { key: "fact_check", label: "Проверка фактов" },

  { key: "ap_check", label: "Антиплагиат" },

  { key: "exporting", label: "Сборка DOCX/PDF" },

  { key: "done", label: "Готово" },

];



const STATUS_ORDER = ["confirmed", "writing", "fact_check", "ap_check", "exporting", "done"];



export default function GenerationProgress() {

  const { id } = useParams<{ id: string }>();

  const [project, setProject] = useState<GenProject | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;

    trackGenProject(id);
    void adoptProject(id);
    setLoadError(null);

    const es = new EventSource(`/api/generate/${id}/events`);

    es.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data) as GenProject & { error?: string };
        if (data.error === "not_found") {
          setLoadError("Проект не найден. Проверьте ссылку или создайте новую генерацию.");
          es.close();
          return;
        }
        setProject((prev) => ({ ...prev, ...data }));
        if (data.status === "done" || data.status === "error") es.close();
      } catch {
        /* ignore */
      }
    };

    es.onerror = () => {
      /* SSE может оборваться — опрос ниже подхватит */
    };

    const load = () => {
      getProject(id)
        .then((p) => {
          setProject(p);
          setLoadError(null);
        })
        .catch(() => {
          setLoadError("Не удалось загрузить статус. Обновите страницу.");
        });
    };

    load();
    const poll = setInterval(load, 8000);

    return () => {
      es.close();
      clearInterval(poll);
    };
  }, [id]);



  const status = project?.status ?? "confirmed";

  const progress = project?.progress ?? 0;

  const done = status === "done";

  const failed = status === "error";

  const statusIdx = STATUS_ORDER.indexOf(status);



  return (

    <div className="mx-auto max-w-xl space-y-8">

      <div className="text-center">

        <h1 className="text-2xl font-bold">{done ? "Работа готова" : failed ? "Ошибка" : "Генерация…"}</h1>

        {project?.topic && <p className="mt-2 text-gray-600">«{project.topic}»</p>}

        {done && project?.scoreAp != null && (

          <p className="mt-2 text-sm text-green-700">Уникальность: {Math.round(project.scoreAp)}%</p>

        )}

        {done && project?.timing?.durationFormatted && (
          <p className="mt-2 text-sm text-gray-600">Время генерации: {project.timing.durationFormatted}</p>
        )}

        {done && project?.usage && (
          <div className="mt-4 rounded-lg bg-gray-50 p-4 text-left text-sm text-gray-700">

            <p className="font-medium">Затраты на генерацию</p>

            <p className="mt-1">

              ≈ ${project.usage.totalCostUsd.toFixed(4)} · {project.usage.totalTokens.toLocaleString("ru-RU")} токенов

            </p>

            {project.usage.models.length > 0 && (

              <p className="mt-1 text-gray-500">Модели: {project.usage.models.join(", ")}</p>

            )}

          </div>

        )}

      </div>



      {loadError && (
        <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{loadError}</p>
      )}

      {!done && !failed && !loadError && (

        <div className="flex justify-center">

          <Loader2 className="h-12 w-12 animate-spin text-orange-500" />

        </div>

      )}



      <div className="h-3 overflow-hidden rounded-full bg-gray-100">

        <div

          className="h-full rounded-full bg-orange-500 transition-all duration-500"

          style={{ width: `${progress}%` }}

        />

      </div>

      <p className="text-center text-sm text-gray-500">{progress}%</p>

      {project?.usage && !done && (

        <p className="text-center text-xs text-gray-400">

          Затраты: ≈ ${project.usage.totalCostUsd.toFixed(4)} · {project.usage.models.join(", ") || "—"}

        </p>

      )}



      <ul className="space-y-2">

        {STEPS.map((s) => {

          const stepIdx = STATUS_ORDER.indexOf(s.key);

          const active = status === s.key;

          const past = statusIdx > stepIdx || status === "done";

          return (

            <li

              key={s.key}

              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${

                active ? "bg-orange-50 font-medium text-orange-700" : past ? "text-green-700" : "text-gray-400"

              }`}

            >

              <span className={`h-2 w-2 rounded-full ${past || active ? "bg-orange-500" : "bg-gray-200"}`} />

              {s.label}

            </li>

          );

        })}

      </ul>



      {failed && (

        <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{project?.errorText ?? "Неизвестная ошибка"}</p>

      )}



      {done && id && (

        <div className="grid gap-3">

          <a

            href={previewUrl(id)}

            target="_blank"

            rel="noreferrer"

            className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white py-3 font-medium hover:bg-gray-50"

          >

            <Eye className="h-5 w-5 text-orange-500" />

            Просмотреть работу

          </a>

          <a

            href={downloadUrl(id, "docx")}

            className="flex items-center justify-center gap-2 rounded-xl bg-orange-500 py-3 font-semibold text-white hover:bg-orange-600"

          >

            <FileText className="h-5 w-5" />

            Скачать Word (DOCX)

          </a>

          {project?.hasPdf && (

            <a

              href={downloadUrl(id, "pdf")}

              className="flex items-center justify-center gap-2 rounded-xl border border-orange-200 py-3 font-medium text-orange-700 hover:bg-orange-50"

            >

              <Download className="h-5 w-5" />

              Скачать PDF

            </a>

          )}

        </div>

      )}



      <div className="text-center">

        <Link to="/generate" className="text-sm text-gray-500 hover:text-orange-600">

          Новая генерация

        </Link>

      </div>

    </div>

  );

}

