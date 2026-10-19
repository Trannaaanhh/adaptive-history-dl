FROM python:3.11-slim
WORKDIR /workspace/services/core-service
COPY services/core-service/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt
COPY services/core-service/ ./
COPY scripts/ /workspace/scripts/
COPY data/ /workspace/data/
ENV PYTHONUNBUFFERED=1
EXPOSE 8000
CMD ["python", "bootstrap.py"]
