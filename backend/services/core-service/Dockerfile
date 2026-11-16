FROM python:3.11-slim AS core
WORKDIR /workspace/backend/services/core-service
RUN apt-get update && apt-get install -y --no-install-recommends libcairo2 poppler-utils tesseract-ocr tesseract-ocr-vie tesseract-ocr-eng && rm -rf /var/lib/apt/lists/*
COPY backend/services/core-service/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/services/core-service/ ./
COPY backend/data/init-scripts/01_init_database.sql /workspace/backend/data/init-scripts/01_init_database.sql
ENV PYTHONUNBUFFERED=1
EXPOSE 8000
CMD ["python", "bootstrap.py"]

FROM core AS worker
COPY backend/services/core-service/requirements-worker.txt ./requirements-worker.txt
RUN pip install --no-cache-dir -r requirements-worker.txt

FROM core AS runtime
