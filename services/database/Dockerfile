# Reuse the pgvector build shipped for PostgreSQL 16 instead of compiling it
# against the retired Bullseye PGDG apt repository.
FROM pgvector/pgvector:pg16 AS pgvector

FROM postgis/postgis:16-3.4

COPY --from=pgvector /usr/share/postgresql/16/extension/vector* /usr/share/postgresql/16/extension/
COPY --from=pgvector /usr/lib/postgresql/16/lib/vector.so /usr/lib/postgresql/16/lib/vector.so
