# ---- Stage 1: Install deps & build frontend bundle ----
FROM node:26-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json* ./
# Keep host node_modules available for offline staging environments without internet.
# Pass --build-arg OFFLINE_BUILD=true to skip npm install completely.
COPY node_modules ./node_modules
ARG OFFLINE_BUILD=false
RUN if [ "$OFFLINE_BUILD" = "true" ]; then \
      echo "Offline build: using host node_modules"; \
    elif [ -f package-lock.json ]; then \
      npm ci --no-audit --no-fund || echo "npm ci failed; falling back to host node_modules"; \
    else \
      npm install --no-audit --no-fund || echo "npm install failed; falling back to host node_modules"; \
    fi

COPY . .
RUN npm run build

# ---- Stage 2: Lightweight Node 26 runtime (Express + built-in SQLite) ----
FROM node:26-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000 \
    DATA_DIR=/data

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.ts ./server.ts
COPY --from=builder /app/markdock.config.ts ./markdock.config.ts

RUN mkdir -p /data && chown -R node:node /data /app

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=8s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

CMD ["./node_modules/.bin/tsx", "server.ts"]
