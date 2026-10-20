FROM postgis/postgis:16-3.5

# Cập nhật repo PGDG sang apt-archive (do Debian Bullseye đã chuyển sang archive) và cài đặt pgvector chính thức
RUN echo 'deb [trusted=yes] https://apt-archive.postgresql.org/pub/repos/apt bullseye-pgdg-archive main' > /etc/apt/sources.list.d/pgdg.list && \
    apt-get update && \
    apt-get install -y --no-install-recommends postgresql-16-pgvector && \
    rm -rf /var/lib/apt/lists/*
