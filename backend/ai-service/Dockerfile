# AI Service Dockerfile
# Multi-stage build for production

# Build stage
FROM python:3.11-slim AS builder

WORKDIR /app

# Install build dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements
COPY requirements.txt .

# Install Python dependencies to /install (exclude tensorflow due to dependency conflicts)
RUN grep -v -i '^tensorflow' requirements.txt > /tmp/requirements-no-tf.txt && \
    pip install --no-cache-dir --prefix=/install -r /tmp/requirements-no-tf.txt

# Production stage
FROM python:3.11-slim AS production

# Create non-root user
RUN addgroup --gid 1001 --system appgroup && \
    adduser --uid 1001 --system --ingroup appgroup appuser

WORKDIR /app

# Copy installed dependencies from builder
COPY --from=builder /install /usr/local

# Copy application code
COPY app.py .
COPY providers.py .
COPY requirements.txt .

# Change ownership to appuser
RUN chown -R appuser:appgroup /app

USER appuser

# Expose port
EXPOSE 8000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/health', timeout=5)" || exit 1

# Start application
CMD ["python", "app.py"]