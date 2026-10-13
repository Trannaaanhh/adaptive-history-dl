FROM postgis/postgis:16-3.4

# Debian Bullseye packages were moved to the PostgreSQL and Debian archives.
RUN sed -i 's|http://apt.postgresql.org/pub/repos/apt|https://apt-archive.postgresql.org/pub/repos/apt|g' /etc/apt/sources.list.d/pgdg.list \
    && sed -i 's|http://deb.debian.org/debian-security|https://archive.debian.org/debian-security|g' /etc/apt/sources.list

# Cài đặt công cụ build và git để compile pgvector trên nền PostGIS
RUN apt-get update && apt-get install -y --no-install-recommends \
    postgresql-server-dev-16 \
    build-essential \
    git \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Tải và cài đặt pgvector extension
RUN cd /tmp && \
    git clone --branch v0.7.0 https://github.com/pgvector/pgvector.git && \
    cd pgvector && \
    make with_llvm=no && \
    make with_llvm=no install && \
    rm -rf /tmp/pgvector

# Dọn dẹp build tools để image nhẹ nhất có thể
RUN apt-get purge -y --auto-remove postgresql-server-dev-16 build-essential git && \
    rm -rf /var/lib/apt/lists/*
