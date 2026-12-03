# admin-config-service — built with backend/ as the context so the image includes shared/:
#   docker build -f backend/admin-config-service/Dockerfile backend
# Layout inside the image mirrors the repo: /app/admin-config-service and /app/shared,
# so require('../shared') resolves exactly as it does locally.

# ---- Dependencies ----
FROM node:20-alpine AS deps
WORKDIR /app
COPY shared/package.json shared/
RUN cd shared && npm install --omit=dev --no-audit --no-fund
COPY admin-config-service/package*.json admin-config-service/
# @easyshop/cache is a workspace package (backend/shared/cache), not on the npm
# registry: point it at the local folder, which is also copied into the image.
COPY shared/cache/package.json shared/cache/
RUN cd admin-config-service \
 && npm pkg set "dependencies.@easyshop/cache=file:../shared/cache" \
 && npm install --omit=dev --no-audit --no-fund

# ---- Runtime ----
FROM node:20-alpine AS production
RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001 -G nodejs
WORKDIR /app
COPY --from=deps --chown=nodejs:nodejs /app/shared/node_modules shared/node_modules
COPY --from=deps --chown=nodejs:nodejs /app/admin-config-service/node_modules admin-config-service/node_modules
COPY --chown=nodejs:nodejs shared/ shared/
COPY --chown=nodejs:nodejs admin-config-service/ admin-config-service/

WORKDIR /app/admin-config-service
ENV NODE_ENV=production PORT=3006
USER nodejs
EXPOSE 3006

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3006/health || exit 1

CMD ["node", "server.js"]
