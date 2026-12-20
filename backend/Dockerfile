# ROADGUARD 360 - Backend Dockerfile
# Multi-stage build for production

# Build stage
FROM python:3.11-slim-bookworm AS builder

WORKDIR /app

# Install build dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    libpq-dev \
    # OpenCV dependencies
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender-dev \
    libgl1 \
    && rm -rf /var/lib/apt/lists/*

# Create virtual environment
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

# Copy and install dependencies
COPY backend/requirements.txt ./
# The default Compose stack runs inference on the CPU.
ARG TARGETARCH
RUN pip install --no-cache-dir --upgrade pip && \
    if [ "$TARGETARCH" = "amd64" ]; then \
        grep -E '^(torch|torchvision)==' requirements.txt > /tmp/pytorch-requirements.txt && \
        pip install --no-cache-dir --no-deps --index-url https://download.pytorch.org/whl/cpu \
            -r /tmp/pytorch-requirements.txt; \
    fi && \
    pip install --no-cache-dir -r requirements.txt

# Production stage
FROM python:3.11-slim-bookworm AS production

WORKDIR /app

# Install runtime dependencies (including OpenCV)
RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq5 \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender-dev \
    libgl1 \
    && rm -rf /var/lib/apt/lists/*

# Copy virtual environment from builder
COPY --from=builder /opt/venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
ENV PYTHONPATH="/app/backend:/app"

# Create non-root user
RUN groupadd -r appuser && useradd -r -g appuser appuser
RUN chown -R appuser:appuser /app
USER appuser

# Copy application code
COPY --chown=appuser:appuser backend ./backend
COPY --chown=appuser:appuser database ./database
COPY --chown=appuser:appuser ai-engine ./ai_engine

# Expose port
EXPOSE 8000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/ready', timeout=5)"

# Run application
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]

# Vercel builds the final stage and cannot mount a local model directory.
FROM production AS vercel
ADD --checksum=sha256:f59b3d833e2ff32e194b5bb8e08d211dc7c5bdf144b90d2c8412c47ccfc83b36 --chmod=444 https://github.com/ultralytics/assets/releases/download/v8.2.0/yolov8n.pt /app/yolov8n.pt
ENV YOLO_MODEL_PATH=/app/yolov8n.pt \
    YOLO_CONFIG_DIR=/tmp/fleetguard-yolo \
    PGSSLROOTCERT=/etc/ssl/certs/ca-certificates.crt \
    OMP_NUM_THREADS=2 \
    MKL_NUM_THREADS=2
