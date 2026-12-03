# Dockerfile for EasyShop Frontend
# Multi-stage build for production

# Build stage
FROM node:20-alpine AS build

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
# No per-package lockfile (the root npm workspace owns package-lock.json)
RUN npm install --no-audit --no-fund

# Copy source code
COPY . .

# Build arguments
ARG REACT_APP_API_BASE_URL
ARG REACT_APP_FRONTEND_URL
ENV REACT_APP_API_BASE_URL=$REACT_APP_API_BASE_URL
ENV REACT_APP_FRONTEND_URL=$REACT_APP_FRONTEND_URL

# Build the application. Lint is skipped here: without the root workspace
# lockfile, npm resolves newer ESLint plugins that react-scripts 5 can't load.
ENV DISABLE_ESLINT_PLUGIN=true
RUN npm run build

# Production stage
FROM nginx:alpine AS production

# Create non-root user
RUN addgroup -g 1001 -S nginxuser && \
    adduser -S nginxuser -u 1001 -G nginxuser

# Copy build files from the previous stage
COPY --from=build /app/build /usr/share/nginx/html

# Copy custom nginx configuration
COPY nginx.conf /etc/nginx/nginx.conf

# Create nginx directories and set permissions
RUN mkdir -p /var/cache/nginx /var/run /var/log/nginx && \
    chown -R nginxuser:nginxuser /var/cache/nginx /var/run /var/log/nginx /usr/share/nginx/html

# Copy nginx.conf with proper ownership
COPY --chown=nginxuser:nginxuser nginx.conf /etc/nginx/nginx.conf

USER nginxuser

# Expose port
EXPOSE 8080

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:8080/health || exit 1

# Start nginx
CMD ["nginx", "-g", "daemon off;"]