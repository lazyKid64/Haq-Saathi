# syntax=docker/dockerfile:1

# ---------- build stage: compile frontend + server ----------
FROM node:20-bookworm-slim AS build
WORKDIR /app
ENV PUPPETEER_SKIP_DOWNLOAD=true
# npm 10 (bundled with node 20) can crash mid-install ("Exit handler never called")
# while still exiting 0; pin npm 11 to match the lockfile generator.
RUN npm install -g npm@11.6.2 --no-audit --no-fund
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/
COPY server/package.json server/
RUN npm ci --no-audit --no-fund && test -x node_modules/.bin/tsc && test -x node_modules/.bin/vite
COPY . .
RUN npm run build

# ---------- runtime stage ----------
FROM node:20-bookworm-slim AS runtime
WORKDIR /app

# System Chromium (for Puppeteer HTML→PDF) + Noto fonts so every Indic script
# and Urdu (Naskh) shapes correctly in PDFs. Package names verified for bookworm.
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      chromium \
      fonts-noto-core \
      fonts-noto-ui-core \
      fontconfig \
      ca-certificates \
 && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production \
    PORT=8080 \
    PUPPETEER_SKIP_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

RUN npm install -g npm@11.6.2 --no-audit --no-fund
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/
COPY server/package.json server/
RUN npm ci --omit=dev --workspace server --no-audit --no-fund \
 && node -e "require.resolve('express'); require.resolve('zod')" \
 && npm cache clean --force

COPY --from=build /app/server/dist server/dist
COPY --from=build /app/server/data server/data
COPY --from=build /app/frontend/dist frontend/dist
# Locale JSON is the single source of truth for PDF text too.
COPY --from=build /app/frontend/src/i18n/locales frontend/src/i18n/locales

USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://localhost:8080/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server/dist/index.js"]
