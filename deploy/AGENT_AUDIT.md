# Аудит проекта (read-only контекст для агента)

> Обновлено после правок из другой IDE. **Git-репозиторий в `c:\плагиат` не инициализирован** — diff по коммитам недоступен; ниже — структура и логические изменения по коду.

---

## 1. Что это за проект

**Сервис:** plagiat.neeklo.ru — антиплагиат + AI-рерайт документов + **генерация ВКР** (`/generate`).

| Слой | Стек |
|------|------|
| Frontend | React, Vite, Tailwind, React Router |
| Backend | Node.js, Express, TypeScript, Prisma, BullMQ |
| БД | PostgreSQL 16 |
| Очереди | Redis + BullMQ |
| AI | OpenRouter (DeepSeek, Gemini) |
| AP | Mock + Playwright (interun.antiplagiat.ru) |
| Prod | Docker на `root@212.67.9.173`, `/opt/plagiat` |

Подробности деплоя: [`deploy/SERVER.md`](SERVER.md).

---

## 2. Структура репозитория

```
плагиат/
├── backend/                 # API + worker + генерация
│   ├── src/
│   │   ├── index.ts         # API (inline workers в dev)
│   │   ├── worker.ts        # prod worker
│   │   ├── routes/          # auth, orders, generate, settings…
│   │   ├── queue/           # orders + vkr-generation
│   │   └── services/
│   │       ├── generation/  # пайплайн ВКР (34 модуля)
│   │       ├── rewrite/     # рерайт заказов
│   │       ├── antiplagiat/
│   │       ├── extract/, docxgen/, report/
│   ├── prisma/              # schema + migrations 0001–0003
│   └── scripts/             # resume-gen, repair-export, benchmarks…
├── frontend/
│   └── src/
│       ├── pages/generate/  # публичный UI генерации
│       └── lib/             # generate-api, gen-project-store
├── deploy/
│   ├── docker-compose.server.yml  # prod plagiat.neeklo.ru
│   ├── SERVER.md
│   └── AGENT_AUDIT.md             # этот файл
├── docker-compose.yml       # local: только postgres+redis
└── docker-compose.prod.yml  # полный стек
```

---

## 3. Два конвейера

### A. Рерайт заказов (оригинальный продукт)

```
POST /api/orders → BullMQ orders → processor.ts
  extract → AP before → rewrite → docx → AP after → PDF report
```

### B. Генерация ВКР

```
POST /api/generate/start → research_plan (worker)
  → plan_ready → POST /confirm → full_generate (worker)
```

**`orchestrator.ts` — этапы `full_generate`:**

1. `writing` — `writeSection()` по всем секциям (resume: пропуск `done` с content > 80)
2. `fact_check` — `auditSectionStrict()` + retry
3. `sanitizeAllSections` + **`ensureSectionDepth()`** (quality-gate)
4. `runApPass()` — anti-AI + AP iterations + rewrite
5. `finalizeExports()` — **enforceQualityBeforeExport()** → DOCX/PDF/preview

---

## 4. Изменения другой IDE (ключевое)

### 4.1 Новые модули

| Файл | Назначение |
|------|------------|
| `quality-gate.ts` | Контроль объёма/источников/утечек; `ensureSectionDepth()` — LLM-доработка коротких разделов; `enforceQualityBeforeExport()` — блокирует export при error |
| `neeklo-parser.ts` | Интеграция `api.neeklo.ru/parser/jobs` — парсинг URL, `researchSourcesViaNeeklo()`, `parsePage()` |

### 4.2 Усиленный research (`source-research.ts`)

- **Neeklo parser** — до 10 кандидатов через API (нужен `NEEKLO_PARSER_KEY`)
- **`seedCompanySources()`** — захардкоженные источники для КУПИШУЗ/Lamoda (RBC, T-Bank, Retail.ru, CyberLeninka…)
- **`isTopicallyGroundedSource()`** — отсекает кандидатов без keyword overlap с темой
- **`verifyCandidateStrict()`** — строгая верификация excerpt
- **Fail-fast:** если verified < `GEN_MIN_SOURCES` → `status: error`, throw (worker: `UnrecoverableError`)
- RU-first providers + cap на зарубежные (`source-russia.ts`)
- Blocklist: studopedia, vlsu, чужие ВКР по объекту (`source-blocklist.ts`)

### 4.3 Source verifier (`source-verifier.ts`)

- Fallback: **`parsePage(url)`** через Neeklo перед прямым fetch
- User-Agent: `VKR-Gen/1.0`

### 4.4 Quality gate в export (`ap-pass.ts` → `finalizeExports`)

Перед сборкой DOCX вызывается `enforceQualityBeforeExport()`:

- мин. объём body (`COMPLIANCE.targetWordsMin`)
- ≥9 параграфов, intro/conclusion/bib
- релевантные источники = все verified (иначе error `offtopic_sources`)
- нет JSON/FIGURES_JSON leaks

**При fail:** `status: error`, progress 95, генерация не завершается.

### 4.5 Worker (`generation-worker.ts`)

| Изменение | Детали |
|-----------|--------|
| `lockDuration: 45min` | Длинные секции не должны падать как stalled |
| `markStaleGenerationProjects()` | Проекты без docx > 3ч → error (при старте worker) |
| `UnrecoverableError` | Не ретраить «мало источников» / quality gate |
| `failed` handler | Пишет errorText в проект |

### 4.6 БД (migration `0003`)

- **`sessionToken` больше не UNIQUE** — несколько проектов на одну cookie-сессию
- Endpoint `POST /api/generate/:id/adopt` — привязка проекта к браузеру

### 4.7 AP / anti-AI (из предыдущих сессий, сохранено)

- `anti-ai-pass.ts`, `ap-banned-phrases.ts`
- `ap-pass.ts`: target 82%, до 5 итераций, full rewrite, strict heuristic при mock
- `originality-analyzer.ts`, калибровка `mock.ts`

### 4.9 Расширенный отчёт + AI-детекция (новое)

| Файл | Изменение |
|------|-----------|
| **`antiplagiat/ai-detection.ts`** | Новый модуль `detectAiContent()` — эвристическая оценка доли ИИ-текста (0–99%): сигналы burstiness (CV длины предложений), клише, переходы, однотипность зачинов, TTR, пунктуация, самоповтор 4-грамм. Возвращает `aiScore`, `verdict`, `confidence`, `signals[]`, `suspiciousSentences[]` |
| `antiplagiat/types.ts` | `ApResult.ai?: AiDetectionSummary` |
| `antiplagiat/mock.ts` | Вызывает `detectAiContent(text)` → `result.ai` |
| `report/types.ts` | `ReportScores.aiScore`, `DocumentInfo.documentNumber`, `ReportSource`, `ReportData.{searchModules, sourcesDetailed, aiBefore, aiAfter}` |
| `report/index.ts` | `buildReportData` заполняет AI before/after (fallback `detectAiContent` для real-провайдера), `№ документа` (хеш), расширенные источники (доля в тексте/в отчёте, модуль поиска), список модулей поиска |
| **`report/template.ts`** | Полностью переписан: **5 метрик** (+ «Подозрение на ИИ»), блок «Параметры проверки» + модули поиска, **секция модуля ИИ** (вердикт, шкалы сигналов, подозрительные предложения), таблица источников в стиле Антиплагиат (№/доля в тексте/доля в отчёте/модуль/комментарий), **тепловая карта** по разделам |

Проверка детектора: AI-текст ~82% (high), живой ~23% (low).

Тестовый скрипт: `backend/scripts/ai-detect-test.cjs` (`docker exec plagiat-backend-1 node /tmp/ai-detect-test.cjs`).

### 4.8 Frontend (генерация)

| Файл | Роль |
|------|------|
| `GenerationList.tsx` | Список + poll; `/projects` включает active за 24ч |
| `GenerationProgress.tsx` | SSE + poll 8s; adopt + trackGenProject |
| `generate-api.ts` | `adoptProject()`, `getProjects()` |
| `gen-project-store.ts` | localStorage `gen_project_ids` |

**Маршруты:** `/generate`, `/generate/works`, `/generate/:id/plan`, `/generate/:id/progress`

---

## 5. API генерации (`/api/generate`)

| Method | Path | Описание |
|--------|------|----------|
| POST | `/start` | Создать проект + `research_plan` |
| GET | `/projects` | session + ids + active 24h |
| POST | `/:id/adopt` | Привязать к cookie |
| GET | `/:id` | Статус |
| GET/PUT | `/:id/plan` | Outline |
| POST | `/:id/confirm` | Запуск `full_generate` (min sources) |
| GET | `/:id/events` | SSE прогресс |
| GET | `/:id/preview`, `/:id/download/:format` | Выдача |

---

## 6. Env (важное для генерации)

| Переменная | Default / prod |
|------------|----------------|
| `GEN_MIN_SOURCES` | 40 (compose), на prod часто 12 |
| `GEN_SOURCE_YEAR_MIN/MAX` | 2023–2026 |
| `NEEKLO_PARSER_URL/KEY` | api.neeklo.ru/parser |
| `GEN_MODEL_*` | classify=gemini, plan/write/audit=deepseek |
| `ANTIPLAGIAT_PROVIDER` | mock на prod |
| `DISABLE_INLINE_WORKER` | 1 на prod (отдельный worker) |

---

## 7. Скрипты ops

| Скрипт | Когда |
|--------|-------|
| `scripts/resume-gen.mjs` | Застряла/упала full_generate |
| `scripts/rerun-ap-pass.mjs` | Только AP-pass + export |
| `scripts/repair-export.mjs` | Sanitize + пересборка DOCX |
| `scripts/run-gen-prod.sh` | E2E тест на сервере |

---

## 8. Prod-грабли (из опыта)

| Симптом | Причина | Действие |
|---------|---------|----------|
| 502 на `/api` | frontend nginx кэширует IP backend | `docker restart plagiat-frontend-1` |
| Прогресс 0% / «не загрузить статус» | 502 или backend crash (adopt + unique sessionToken — исправлено) | restart + migration 0003 |
| Застряло на 66% | BullMQ stalled / worker restart | `resume-gen.mjs` |
| «Мои работы» пусто | Проект без cookie / до fix adopt | refresh `/generate/works` |
| Error «мало источников» | Strict research + GEN_MIN_SOURCES | тема / parser key / seed sources |
| Error quality gate | Мало слов / off-topic sources / leaks | логи `generation_log`, quality step |

---

## 9. Типичный prod project ID (KUPISHUZ)

- Активная перегенерация: `fbde6453-5fed-4bf6-9d98-a94076fb100b`
- Предыдущая (done, mock AP ~90%): `593fa6a6-a3a1-4477-86ac-6cd422266cbc`

Real Antiplagiat по старой: **~67%** (цель ≥80%).

---

## 10. Что НЕ трогать без необходимости

- Host nginx / Let's Encrypt других сайтов на VPS
- `.env` на сервере (секреты)
- `seedCompanySources` — только KUPISHUZ/Lamoda; для других тем пустой массив

---

## 11. Карта зависимостей generation/

```
source-research ──→ neeklo-parser, source-verifier, providers/*, source-blocklist, source-relevance, source-russia
outline ──→ llm
writer ──→ fact-guard, empirical-guard, citations, figures-json
orchestrator ──→ writer, quality-gate, ap-pass
ap-pass ──→ anti-ai-pass, originality-analyzer, synergy-docx, quality-gate (export)
synergy-docx ──→ compliance-spec, text-cleanup, bibliography
```

---

*Файл только для контекста агента. При следующих правках — обновлять секцию 4.*
