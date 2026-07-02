#!/usr/bin/env bash
set -e
KEY="$1"
cd /opt/plagiat

# .env — резервный источник, если настройки в БД сбросятся
grep -q '^OPENROUTER_API_KEY=' .env && sed -i "s|^OPENROUTER_API_KEY=.*|OPENROUTER_API_KEY=$KEY|" .env || echo "OPENROUTER_API_KEY=$KEY" >> .env
grep -q '^AI_PROVIDER=' .env && sed -i 's|^AI_PROVIDER=.*|AI_PROVIDER=real|' .env || echo 'AI_PROVIDER=real' >> .env
grep -q '^OPENROUTER_MODEL=' .env || echo 'OPENROUTER_MODEL=deepseek/deepseek-chat' >> .env

docker exec -e OR_KEY="$KEY" plagiat-backend-1 node -e "
const { setSetting } = require('./dist/services/settings.service');
(async () => {
  await setSetting('ai_provider', 'real');
  await setSetting('openrouter_api_key', process.env.OR_KEY);
  await setSetting('openrouter_model', 'deepseek/deepseek-chat');
  console.log('settings_ok');
})().catch(e => { console.error(e); process.exit(1); });
"

cd /opt/plagiat
docker compose -p plagiat -f deploy/docker-compose.server.yml --env-file .env up -d backend worker
echo DONE
