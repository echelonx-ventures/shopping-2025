# admin-seller-service — built with backend/ as the context so the image includes shared/:
#   docker build -f backend/admin-seller-service/Dockerfile backend
# Layout inside the image mirrors the repo: /app/admin-seller-service and /app/shared,
# so require('../shared') resolves exactly as it does locally.

# ---- Dependencies ----
FROM node:20-alpine AS deps
WORKDIR /app
COPY shared/package.json shared/
RUN cd shared && npm install --omit=dev --no-audit --no-fund
COPY admin-seller-service/package*.json admin-seller-service/
RUN cd admin-seller-service && npm install --omit=dev --no-audit --no-fund

# ---- Runtime ----
FROM node:20-alpine AS production
RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001 -G nodejs
WORKDIR /app
COPY --from=deps --chown=nodejs:nodejs /app/shared/node_modules shared/node_modules
COPY --from=deps --chown=nodejs:nodejs /app/admin-seller-service/node_modules admin-seller-service/node_modules
COPY --chown=nodejs:nodejs shared/ shared/
COPY --chown=nodejs:nodejs admin-seller-service/ admin-seller-service/

WORKDIR /app/admin-seller-service
ENV NODE_ENV=production PORT=3011
USER nodejs
EXPOSE 3011

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3011/health || exit 1

CMD ["node", "server.js"]
