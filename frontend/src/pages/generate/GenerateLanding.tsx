import { useEffect, useState } from "react";

import { useNavigate } from "react-router-dom";

import { motion } from "framer-motion";

import { Wand2, ShieldCheck, BookOpen, Loader2, ChevronDown } from "lucide-react";

import { apiError, getTodayCount, startGeneration } from "../../lib/generate-api";



const STEPS = [

  { n: 1, title: "Введите тему", desc: "Система ищет 40+ проверенных источников 2023–2026 и строит план ВКР" },

  { n: 2, title: "Проверьте план", desc: "Редактируйте главы и параграфы, затем подтвердите структуру" },

  { n: 3, title: "Получите работу", desc: "Генерация текста, fact-check, антиплагиат и скачивание DOCX/PDF" },

];



const FAQ = [

  {

    q: "Сколько страниц получится?",

    a: "Целевой объём — 60–80 страниц по методичке Synergy: введение, 3 главы, заключение, список литературы и приложения.",

  },

  {

    q: "Откуда берутся источники?",

    a: "OpenAlex, Crossref, CyberLeninka, audit-it.ru, klerk.ru, eLibrary, URAIT, Habr, CNews и другие. Верификация через api.neeklo.ru/parser и официальные API.",

  },

  {

    q: "Можно ли править план?",

    a: "Да. На втором шаге можно переименовать главы и параграфы перед генерацией текста.",

  },

  {

    q: "Проверяется ли уникальность?",

    a: "После сборки работы запускается проверка антиплагиата и автоматический рерайт до целевого порога уникальности.",

  },

  {

    q: "Какие форматы на выходе?",

    a: "HTML-просмотр, DOCX по шаблону Synergy и PDF для печати.",

  },

];



export default function GenerateLanding() {

  const [topic, setTopic] = useState("");

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState("");

  const [today, setToday] = useState(0);

  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const navigate = useNavigate();



  useEffect(() => {

    getTodayCount().then(setToday).catch(() => {});

  }, []);



  async function submit(e: React.FormEvent) {

    e.preventDefault();

    if (topic.trim().length < 5) {

      setError("Введите тему не короче 5 символов");

      return;

    }

    setLoading(true);

    setError("");

    try {

      const { id } = await startGeneration(topic.trim());

      navigate(`/generate/${id}/plan`);

    } catch (err) {

      setError(apiError(err));

    } finally {

      setLoading(false);

    }

  }



  return (

    <div className="space-y-12">

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="text-center">

        <p className="mb-2 text-sm text-orange-600">★ Генерация на реальных источниках 2023–2026</p>

        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">

          Сгенерируй <span className="text-orange-500">ВКР</span> с проверенным планом

        </h1>

        <p className="mx-auto mt-3 max-w-xl text-gray-600">

          Сначала план и источники — вы подтверждаете — затем полный текст по методичке Synergy

        </p>

      </motion.div>



      <motion.div

        initial={{ opacity: 0, y: 16 }}

        animate={{ opacity: 1, y: 0 }}

        transition={{ delay: 0.1 }}

        className="mx-auto max-w-2xl rounded-2xl border border-orange-100 bg-white p-6 shadow-lg shadow-orange-500/5"

      >

        <div className="mb-4 flex gap-2">

          <span className="rounded-full bg-orange-500 px-4 py-1.5 text-sm font-medium text-white">

            ВКР (Диплом) · 60–80 стр.

          </span>

          <span className="rounded-full bg-gray-100 px-4 py-1.5 text-sm text-gray-400">Курсовая · скоро</span>

        </div>



        <form onSubmit={submit} className="space-y-4">

          <input

            type="text"

            value={topic}

            onChange={(e) => setTopic(e.target.value)}

            placeholder="Введите тему ВКР, и мы начнём с поиска источников и плана"

            className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3.5 text-base text-gray-900 caret-orange-500 placeholder:text-gray-500 shadow-sm outline-none transition focus:border-orange-400 focus:ring-2 focus:ring-orange-400/40"

          />

          {error && <p className="text-sm text-red-600">{error}</p>}

          <button

            type="submit"

            disabled={loading}

            className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 py-3.5 font-semibold text-white transition hover:bg-orange-600 disabled:opacity-60"

          >

            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Wand2 className="h-5 w-5" />}

            {loading ? "Ищем источники…" : "Сгенерировать план"}

          </button>

        </form>



        <p className="mt-4 text-center text-xs text-gray-400">

          Генераций сегодня: {today || "—"}

        </p>

      </motion.div>



      <section>

        <h2 className="mb-6 text-center text-xl font-bold">Как это работает</h2>

        <div className="grid gap-4 md:grid-cols-3">

          {STEPS.map(({ n, title, desc }) => (

            <div key={n} className="rounded-xl border border-gray-100 bg-white p-5">

              <span className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-orange-500 text-sm font-bold text-white">

                {n}

              </span>

              <p className="font-semibold">{title}</p>

              <p className="mt-2 text-sm text-gray-500">{desc}</p>

            </div>

          ))}

        </div>

      </section>



      <div className="grid gap-4 md:grid-cols-3">

        {[

          { icon: BookOpen, title: "40+ источников", desc: "OpenAlex, Crossref, CyberLeninka, URAIT, eLibrary…" },

          { icon: ShieldCheck, title: "Без выдумок", desc: "Verified-данные, fact-check и антиплагиат" },

          { icon: Wand2, title: "Word + PDF", desc: "Просмотр, скачивание DOCX и PDF по Synergy" },

        ].map(({ icon: Icon, title, desc }) => (

          <div key={title} className="rounded-xl border border-gray-100 bg-white p-4 text-center">

            <Icon className="mx-auto mb-2 h-8 w-8 text-orange-500" />

            <p className="font-medium">{title}</p>

            <p className="mt-1 text-sm text-gray-500">{desc}</p>

          </div>

        ))}

      </div>



      <section className="mx-auto max-w-2xl">

        <h2 className="mb-4 text-center text-xl font-bold">Частые вопросы</h2>

        <div className="space-y-2">

          {FAQ.map((item, i) => (

            <div key={item.q} className="rounded-xl border border-gray-100 bg-white">

              <button

                type="button"

                onClick={() => setOpenFaq(openFaq === i ? null : i)}

                className="flex w-full items-center justify-between px-4 py-3 text-left font-medium"

              >

                {item.q}

                <ChevronDown className={`h-5 w-5 shrink-0 transition ${openFaq === i ? "rotate-180" : ""}`} />

              </button>

              {openFaq === i && (

                <p className="border-t border-gray-50 px-4 py-3 text-sm text-gray-600">{item.a}</p>

              )}

            </div>

          ))}

        </div>

      </section>

    </div>

  );

}

