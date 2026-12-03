# loyalty-service — built with backend/ as the context so the image includes shared/:
#   docker build -f backend/loyalty-service/Dockerfile backend
# Layout inside the image mirrors the repo: /app/loyalty-service and /app/shared,
# so require('../shared') resolves exactly as it does locally.

# ---- Dependencies ----
FROM node:20-alpine AS deps
WORKDIR /app
COPY shared/package.json shared/
RUN cd shared && npm install --omit=dev --no-audit --no-fund
COPY loyalty-service/package*.json loyalty-service/
RUN cd loyalty-service && npm install --omit=dev --no-audit --no-fund

# ---- Runtime ----
FROM node:20-alpine AS production
RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001 -G nodejs
WORKDIR /app
COPY --from=deps --chown=nodejs:nodejs /app/shared/node_modules shared/node_modules
COPY --from=deps --chown=nodejs:nodejs /app/loyalty-service/node_modules loyalty-service/node_modules
COPY --chown=nodejs:nodejs shared/ shared/
COPY --chown=nodejs:nodejs loyalty-service/ loyalty-service/

WORKDIR /app/loyalty-service
ENV NODE_ENV=production PORT=3010
USER nodejs
EXPOSE 3010

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3010/health || exit 1

CMD ["node", "server.js"]
