#!/usr/bin/env bash
set -e
cd /opt/plagiat
if [ -f .env ]; then
  echo "ENV_ALREADY_EXISTS"
  exit 0
fi
PGP=$(openssl rand -hex 16)
JWT=$(openssl rand -hex 32)
CRY=$(openssl rand -hex 32)
ADP=$(openssl rand -base64 18 | tr -dc 'A-Za-z0-9' | cut -c1-16)
cat > .env <<EOF
POSTGRES_USER=plagiat
POSTGRES_PASSWORD=$PGP
POSTGRES_DB=plagiat
CORS_ORIGIN=https://plagiat.neeklo.ru
PUBLIC_BASE_URL=https://plagiat.neeklo.ru
JWT_SECRET=$JWT
JWT_EXPIRES_IN=24h
CRYPTO_KEY=$CRY
ADMIN_EMAIL=admin@neeklo.ru
ADMIN_PASSWORD=$ADP
ADMIN_NAME=Administrator
AI_PROVIDER=mock
ANTIPLAGIAT_PROVIDER=mock
OPENROUTER_MODEL=deepseek/deepseek-chat
EOF
chmod 600 .env
echo "CREATED"
echo "ADMIN_EMAIL=admin@neeklo.ru"
echo "ADMIN_PASSWORD=$ADP"
