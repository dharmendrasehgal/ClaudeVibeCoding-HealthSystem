FROM node:20-slim AS base
WORKDIR /app

# ── Install deps ──────────────────────────────────────────────────────────────
FROM base AS deps
ENV NODE_TLS_REJECT_UNAUTHORIZED=0
COPY package*.json ./
RUN npm install --omit=dev && cp -r node_modules /tmp/prod_node_modules
RUN npm install

# ── Build TypeScript ──────────────────────────────────────────────────────────
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ── Production image ──────────────────────────────────────────────────────────
FROM base AS runner
RUN addgroup --system appgroup && adduser --system --ingroup appgroup appuser

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/migrations ./migrations
COPY --from=deps /tmp/prod_node_modules ./node_modules
COPY package.json ./

RUN chown -R appuser:appgroup /app
USER appuser

EXPOSE 4000

# Run migrations then start the server
CMD ["sh", "-c", "node dist/migrate.js && node dist/index.js"]
