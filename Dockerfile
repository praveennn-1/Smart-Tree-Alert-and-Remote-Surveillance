# Stage 1: Build React + Vite frontend
FROM node:22-bookworm-slim AS client-builder
WORKDIR /app/client

COPY client/package*.json ./
RUN npm ci

COPY client/ ./
RUN npm run build

# Stage 2: Production Express API + static frontend bundle for Render
FROM node:22-bookworm-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=10000
ENV MONGOMS_DOWNLOAD_DIR=/app/.cache/mongodb-binaries

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates libcurl4 libssl3 \
  && rm -rf /var/lib/apt/lists/*

COPY server/package*.json ./server/
RUN npm --prefix server ci --omit=dev

# Pre-download MongoDB binary so in-memory replica set boots fast offline/on Render
RUN mkdir -p /app/.cache/mongodb-binaries \
  && cd /app/server && node -e "import('mongodb-memory-server').then(async ({ MongoBinary }) => { await MongoBinary.getPath(); })"

COPY server/src ./server/src
COPY --from=client-builder /app/client/dist ./client/dist

RUN mkdir -p /app/server/uploads && chown -R node:node /app
USER node

EXPOSE 10000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 10000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server/src/index.js"]
