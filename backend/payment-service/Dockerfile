# payment-service — built with backend/ as the context so the image includes shared/:
#   docker build -f backend/payment-service/Dockerfile backend
# Layout inside the image mirrors the repo: /app/payment-service and /app/shared,
# so require('../shared') resolves exactly as it does locally.

# ---- Dependencies ----
FROM node:20-alpine AS deps
WORKDIR /app
COPY shared/package.json shared/
RUN cd shared && npm install --omit=dev --no-audit --no-fund
COPY payment-service/package*.json payment-service/
RUN cd payment-service && npm install --omit=dev --no-audit --no-fund

# ---- Runtime ----
FROM node:20-alpine AS production
RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001 -G nodejs
WORKDIR /app
COPY --from=deps --chown=nodejs:nodejs /app/shared/node_modules shared/node_modules
COPY --from=deps --chown=nodejs:nodejs /app/payment-service/node_modules payment-service/node_modules
COPY --chown=nodejs:nodejs shared/ shared/
COPY --chown=nodejs:nodejs payment-service/ payment-service/

WORKDIR /app/payment-service
ENV NODE_ENV=production PORT=3004
USER nodejs
EXPOSE 3004

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3004/health || exit 1

CMD ["node", "server.js"]
