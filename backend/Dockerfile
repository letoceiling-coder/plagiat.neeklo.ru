# Backend образ на базе официального образа Playwright
# (включает Node + Chromium и системные зависимости для PDF-отчёта и проверки АП).
FROM mcr.microsoft.com/playwright:v1.61.1-jammy

WORKDIR /app
ENV NODE_ENV=production

# Зависимости (prisma generate в postinstall требует наличия схемы — копируем её заранее).
# --include=dev обязателен: NODE_ENV=production иначе пропустит devDeps, нужные для сборки.
COPY package*.json ./
COPY prisma ./prisma
RUN npm install --include=dev --no-audit --no-fund

# Исходники и сборка
COPY tsconfig.json ./
COPY src ./src
RUN npm run build && \
    cp -r src/services/generation-v2/prompts/research dist/services/generation-v2/prompts/ && \
    npm prune --omit=dev

EXPOSE 4000

# По умолчанию запускается API (+ inline-воркер). В проде воркер вынесен
# в отдельный сервис (см. docker-compose.prod.yml) через переопределение команды.
CMD ["node", "dist/index.js"]
