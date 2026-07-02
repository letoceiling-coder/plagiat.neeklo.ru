# Сервис антиплагиата и AI-рерайтинга

Внутренний веб-сервис по ТЗ neeklo.studio v1.0: загрузка студенческой работы → проверка уникальности (Антиплагиат ВУЗ) → AI-рерайт (3 режима) → повторная проверка → выдача переработанного `.docx` и **подробного отчёта с точечными объяснениями причин** (PDF).

Премиум-интерфейс оператора + админ-панель. AI-движок рерайта — **OpenRouter / DeepSeek**.

---

## Возможности

- Загрузка `.docx / .pdf / .doc` (drag & drop, до 50 МБ)
- 3 режима обработки: повышение уникальности, удаление AI-контента, комплексный
- **Итеративный рерайт** до целевого порога уникальности (`rewrite_max_iterations`)
- Сохранение структуры документа: заголовки, списки, **таблицы**
- **Защита от рерайта** списка литературы, сносок и цитат (не переписываются)
- Фоновый конвейер на очереди (BullMQ + Redis) с **реал-тайм прогрессом (SSE)**
- Параллельный рерайт блоков с таймаутами и ретраями OpenRouter
- Проверка через Антиплагиат ВУЗ (Playwright, настраиваемые селекторы) или демо-режим (mock)
- AI-рерайт через OpenRouter/DeepSeek (или демо-режим без ключа)
- **Подробный PDF-отчёт**: сводка до/после, источники, тепловая карта, пофрагментный разбор причин с дифф «до→после»
- Интерактивный разбор отчёта в интерфейсе
- **Telegram-бот** (опционально): загрузка работы и уведомление о готовности с файлами
- Журнал заказов с фильтрами, админ-панель (настройки, пользователи, статистика)
- JWT-авторизация, роли admin/operator, `helmet` + rate-limit на логин, шифрование учёток (AES-256), автоудаление файлов через 30 дней

---

## Стек

| Слой | Технологии |
| --- | --- |
| Frontend | React + TypeScript + Vite + Tailwind |
| Backend | Node.js + Express + TypeScript |
| БД | PostgreSQL (Prisma ORM, совместимо с Supabase) |
| Очередь | BullMQ + Redis |
| AI-рерайт | OpenRouter API (DeepSeek) |
| Проверка АП | Playwright (interun.antiplagiat.ru) |
| Парсинг | mammoth (docx), pdf-parse (pdf), docx (генерация) |

---

## Предварительные требования

> ВАЖНО: на машине должны быть установлены (этого нет в сборке Cursor):

1. **Node.js LTS 20+** (с `npm`) — https://nodejs.org
2. **Docker Desktop** (для Postgres + Redis) — https://www.docker.com/products/docker-desktop
   - Либо локально установленные Postgres и Redis.

Проверка:

```powershell
node -v
npm -v
docker --version
```

---

## Установка и запуск (Windows / PowerShell)

### 1. Поднять Postgres и Redis

Из корня проекта:

```powershell
docker compose up -d
```

### 2. Backend

```powershell
cd backend
copy ..\.env.example .env      # затем при необходимости отредактируйте .env
npm install
npx playwright install chromium   # нужен для PDF-отчёта и реальной проверки АП
npm run prisma:generate
npm run prisma:migrate            # создаёт таблицы
npm run seed                      # создаёт админа и дефолтные настройки
npm run dev                       # API + inline-воркер на http://localhost:4000
```

> Воркер очереди по умолчанию запускается внутри API-процесса.
> Чтобы вынести его отдельно: задайте `DISABLE_INLINE_WORKER=1` и запустите `npm run dev:worker` во втором терминале.

> Миграции БД хранятся в `backend/prisma/migrations`. `npm run prisma:migrate`
> применяет их локально, в проде — `npm run prisma:deploy` (`prisma migrate deploy`).

### Telegram-бот (опционально)

1. Создайте бота у [@BotFather](https://t.me/BotFather), получите токен.
2. Пропишите `TELEGRAM_BOT_TOKEN` в `.env`.
3. Запустите: `npm run dev:bot` (или `npm run start:bot` в проде).

Пользователь присылает боту документ `.docx/.pdf/.doc` (режим можно указать в
подписи: `uniqueness | deai | full`), бот создаёт заказ и по готовности
присылает переработанный файл и подробный отчёт.

### 3. Frontend

В новом терминале:

```powershell
cd frontend
npm install
npm run dev                       # http://localhost:5173
```

### 4. Вход

Откройте http://localhost:5173 и войдите:

- **Email:** `admin@local`
- **Пароль:** `admin123`

(значения настраиваются в `.env`)

---

## Режимы: демо и реальный

По умолчанию сервис работает в **демо-режиме** (`AI_PROVIDER=mock`, `ANTIPLAGIAT_PROVIDER=mock`) — всё работает без ключей и без доступа к Антиплагиату, проценты и фрагменты генерируются правдоподобно. Это удобно для проверки интерфейса и конвейера.

Чтобы включить реальную работу — в **Админ-панели → Настройки**:

1. **Провайдер рерайта** → «Реальный», укажите **API-ключ OpenRouter** (https://openrouter.ai/keys) и модель (`deepseek/deepseek-chat`).
2. **Провайдер проверки** → «Реальный», укажите **URL, логин и пароль** Антиплагиата ВУЗ. Пароль хранится зашифрованно (AES-256).

> Селекторы Playwright для `interun.antiplagiat.ru` вынесены в
> `backend/src/services/antiplagiat/playwright.ts` (константа `SELECTORS`) —
> при необходимости поправьте их под актуальную вёрстку портала.

---

## Демо-прогон

1. Войдите как админ.
2. На главной перетащите тестовую работу (например, `ВКР_Кошевая_2026.docx`).
3. Выберите режим «Комплексный» → «Запустить обработку».
4. Дождитесь прохождения этапов (Загрузка → Проверка → Рерайт → Проверка → Отчёт).
5. Скачайте переработанный `.docx` и **Подробный отчёт (PDF)**, либо откройте интерактивный разбор.

---

## Тесты

Юнит-тесты (без БД/Redis/браузера) — `vitest`:

```powershell
cd backend
npm test
```

Покрытие: AES-256 шифрование, разбивка текста на блоки, mock-Антиплагиат
(метрики/классификация фрагментов/детерминизм), генерация и обратное извлечение
`.docx`, сборка данных отчёта и рендер HTML.

Интеграционный тест полного конвейера на реальном PostgreSQL (без Docker —
поднимает временный embedded-postgres и прогоняет `processOrder`):

```powershell
cd backend
npm install --no-save embedded-postgres
npm run test:integration
```

Проверяет: миграцию схемы, сид, загрузку реального документа, проход всех
этапов (извлечение → проверка → рерайт → генерация → проверка → отчёт),
сохранение `.docx` и подробного PDF, заполнение `reportData`, запись `QueueLog`.

## Деплой на VPS (Docker, полный стек)

Готовые `Dockerfile` (backend на базе образа Playwright с Chromium, frontend на nginx)
и `docker-compose.prod.yml` поднимают весь стек (Postgres + Redis + API + Worker + Frontend):

```bash
cp .env.example .env        # заполните секреты (CRYPTO_KEY, JWT_SECRET, ключи)
docker compose -f docker-compose.prod.yml up -d --build
```

После старта: фронтенд на `http://<vps>:8080`, API проксируется через nginx на `/api`.
Backend-контейнер при запуске применяет миграции (`prisma migrate deploy`) и создаёт админа (seed).
Воркер вынесен в отдельный сервис. Файлы хранятся в именованном томе `storage`.

Telegram-бот (если задан `TELEGRAM_BOT_TOKEN`) поднимается профилем:

```bash
docker compose -f docker-compose.prod.yml --profile bot up -d
```

### HTTPS с автоматическим сертификатом (Caddy + Let's Encrypt)

Направьте A-запись домена на IP сервера, откройте порты 80/443, задайте в `.env`
`DOMAIN` и `ACME_EMAIL`, затем поднимите стек вместе с reverse-proxy Caddy:

```bash
docker compose -f docker-compose.prod.yml -f docker-compose.https.yml up -d --build
```

Caddy сам получит и продлит сертификат; сайт будет доступен по `https://<DOMAIN>`.

## Структура проекта

```
плагиат/
├─ docker-compose.yml          # Postgres + Redis
├─ .env.example                # шаблон переменных окружения
├─ backend/
│  ├─ prisma/schema.prisma     # модели БД
│  └─ src/
│     ├─ index.ts              # Express API (+ inline-воркер)
│     ├─ worker.ts             # отдельный воркер очереди
│     ├─ seed.ts               # админ + дефолтные настройки
│     ├─ auth/                 # JWT, middleware ролей
│     ├─ routes/               # auth, orders, settings, users, stats
│     ├─ queue/                # очередь BullMQ + конвейер обработки
│     └─ services/
│        ├─ extract/           # docx/pdf -> блоки
│        ├─ rewrite/           # OpenRouter/DeepSeek + mock
│        ├─ docxgen/           # генерация .docx
│        ├─ antiplagiat/       # Playwright + mock
│        ├─ report/            # подробный отчёт (HTML -> PDF)
│        ├─ crypto/            # AES-256
│        ├─ storage/           # файловое хранилище
│        └─ settings.service.ts
└─ frontend/
   └─ src/
      ├─ pages/                # Login, Dashboard, Orders, OrderReport, Settings, Users, Stats
      ├─ components/           # Layout, общие компоненты
      └─ lib/                  # api, auth, типы, форматирование
```

---

## API (основное)

| Метод | Путь | Описание |
| --- | --- | --- |
| POST | `/api/auth/login` | Вход, выдача JWT |
| POST | `/api/orders` | Загрузка файла и запуск обработки |
| GET | `/api/orders` | Журнал заказов (фильтры: status, q, from, to) |
| GET | `/api/orders/:id` | Детали заказа + reportData |
| GET | `/api/orders/:id/download/:artifact` | Скачивание (`result`, `report-detailed`, `report-before`, `report-after`, `source`) |
| GET/PUT | `/api/settings` | Настройки (admin) |
| GET/POST/PUT/DELETE | `/api/users` | Пользователи (admin) |
| GET | `/api/stats` | Статистика (admin) |

---

## Безопасность

- JWT (по умолчанию 24 ч), пароли — bcrypt
- Учётные данные Антиплагиата и ключ OpenRouter шифруются AES-256-GCM (ключ — `CRYPTO_KEY`)
- API-ключи не передаются на клиент
- Автоудаление файлов заказов через `FILE_TTL_DAYS` (cron, 03:00)

Сгенерировать `CRYPTO_KEY`:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## Развёртывание на Supabase

БД полностью совместима с Supabase (PostgreSQL). Достаточно указать `DATABASE_URL`
строкой подключения Supabase и выполнить `npm run prisma:deploy`.
Файловое хранилище абстрагировано (`backend/src/services/storage`) — адаптер
Supabase Storage / S3 подключается заменой реализации `StorageProvider`.
