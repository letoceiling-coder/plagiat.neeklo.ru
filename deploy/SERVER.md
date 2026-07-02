# Сервер и деплой plagiat.neeklo.ru

Краткая шпаргалка: где лежит проект, как подключиться и как выкатывать изменения.

---

## Адреса

| Что | Значение |
|-----|----------|
| **Прод-сайт** | https://plagiat.neeklo.ru |
| **SSH** | `root@212.67.9.173` |
| **Каталог на сервере** | `/opt/plagiat` |
| **Локальный репозиторий** | `c:\плагиат` (Windows) |
| **Docker Compose project** | `plagiat` |
| **Compose-файл** | `deploy/docker-compose.server.yml` |
| **Env на сервере** | `/opt/plagiat/.env` (не коммитить, права `600`) |

---

## Подключение к серверу

```bash
ssh root@212.67.9.173
```

После входа:

```bash
cd /opt/plagiat
```

Проверка контейнеров:

```bash
docker compose -p plagiat -f deploy/docker-compose.server.yml ps
```

Проверка API (с сервера):

```bash
curl -s http://127.0.0.1:8097/api/generate/projects | head -c 300
```

Ожидается JSON, не `502 Bad Gateway`.

---

## Архитектура на VPS

```
Интернет → nginx (хост, :80/:443) → 127.0.0.1:8097 (frontend контейнер)
                                              ↓
                                    backend:4000 (только docker-сеть)
                                    postgres, redis, worker
```

- **Host nginx:** `/etc/nginx/sites-enabled/` — конфиг `plagiat.neeklo.ru` (шаблон в репо: `deploy/plagiat.neeklo.ru.conf`).
- **Frontend** слушает только `127.0.0.1:8097`, проксирует `/api/` на `backend:4000`.
- **Backend / worker / postgres / redis** наружу не проброшены.
- Сертификаты Let's Encrypt на хосте — **не трогать** чужие сайты при правках nginx.

Контейнеры:

| Контейнер | Назначение |
|-----------|------------|
| `plagiat-frontend-1` | SPA + nginx → API |
| `plagiat-backend-1` | Express API, миграции, seed |
| `plagiat-worker-1` | BullMQ: заказы рерайта + генерация ВКР |
| `plagiat-postgres-1` | PostgreSQL 16 |
| `plagiat-redis-1` | Redis (очереди) |

---

## Деплой изменений

### 1. Скопировать файлы на сервер (с локальной машины)

Пример — только backend:

```powershell
scp -o BatchMode=yes "c:\плагиат\backend\src\routes\generate.routes.ts" root@212.67.9.173:/opt/plagiat/backend/src/routes/generate.routes.ts
```

Или несколько файлов / каталог целиком через `scp -r`.

### 2. Пересобрать и перезапустить

На сервере:

```bash
cd /opt/plagiat
docker compose -p plagiat -f deploy/docker-compose.server.yml --env-file .env up -d --build backend worker
```

Полный деплой (backend + worker + frontend):

```bash
docker compose -p plagiat -f deploy/docker-compose.server.yml --env-file .env up -d --build backend worker frontend
```

### 3. После пересборки backend — перезапустить frontend

Иначе возможен **502** (nginx во frontend кэширует старый IP backend):

```bash
docker restart plagiat-frontend-1
```

### 4. Проверка

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8097/api/generate/projects
# должно быть 200
```

---

## Первичная настройка .env (если файла ещё нет)

```bash
cd /opt/plagiat
bash deploy/mkenv.sh
```

Скрипт создаёт `.env` со случайными паролями и выводит `ADMIN_PASSWORD`.  
Секреты (OpenRouter, Antiplagiat) — в админке или дописать в `.env` вручную.

---

## Полезные команды

### Логи

```bash
docker logs plagiat-backend-1 --tail 50
docker logs plagiat-worker-1 --tail 50
docker logs plagiat-frontend-1 --tail 30
```

### Миграции БД

Применяются автоматически при старте `backend`. Вручную:

```bash
docker exec plagiat-backend-1 npx prisma migrate deploy
```

### Перезапуск застрявшей генерации ВКР

```bash
docker cp /opt/plagiat/backend/scripts/resume-gen.mjs plagiat-backend-1:/app/resume-gen.mjs
docker exec plagiat-backend-1 node /app/resume-gen.mjs <PROJECT_ID>
```

### Тестовая генерация (на сервере)

```bash
# payload
docker cp /tmp/gen_payload.json plagiat-backend-1:/tmp/gen_payload.json
docker exec plagiat-backend-1 curl -s -X POST http://127.0.0.1:4000/api/generate/start \
  -H "Content-Type: application/json" -d @/tmp/gen_payload.json
```

### Repair export (sanitize + DOCX)

```bash
docker cp /opt/plagiat/backend/scripts/repair-export.mjs plagiat-backend-1:/app/
docker exec plagiat-backend-1 node /app/repair-export.mjs <PROJECT_ID>
```

---

## Структура репозитория (важное)

```
плагиат/
├── backend/          # API, worker, генерация, antiplagiat
├── frontend/         # React SPA
├── deploy/
│   ├── docker-compose.server.yml
│   ├── plagiat.neeklo.ru.conf   # шаблон host nginx
│   ├── mkenv.sh
│   └── SERVER.md                # этот файл
├── .env.example
└── README.md
```

---

## Переменные окружения (prod, типичные)

| Переменная | Назначение |
|------------|------------|
| `CORS_ORIGIN` | https://plagiat.neeklo.ru |
| `PUBLIC_BASE_URL` | https://plagiat.neeklo.ru |
| `AI_PROVIDER` | `openrouter` / `mock` |
| `OPENROUTER_API_KEY` | ключ OpenRouter |
| `ANTIPLAGIAT_PROVIDER` | `real` / `mock` |
| `GEN_MIN_SOURCES` | мин. источников для confirm (на prod часто `12` или `40`) |
| `AUTH_DISABLED` | `1` — без логина на публичном фронте |

Учётки Antiplagiat (логин/пароль) — в таблице `settings` или `.env`, пароль шифруется.

---

## Типичные проблемы

| Симптом | Решение |
|---------|---------|
| **502** на `/api/*` | `docker restart plagiat-frontend-1` |
| Генерация **застряла** на % | worker log: `job stalled` → `resume-gen.mjs` |
| «Мои работы» пусто | обновить страницу; проект привязывается через cookie + `/adopt` |
| Backend падает при открытии прогресса | проверить unique на `sessionToken` (миграция `0003_session_token_not_unique`) |

---

## Безопасность

- Не коммитить `.env`, ключи API, пароли Antiplagiat.
- При правках host nginx не менять конфиги и сертификаты других доменов на сервере.
- SSH только по ключу; пароль root не хранить в репозитории.
