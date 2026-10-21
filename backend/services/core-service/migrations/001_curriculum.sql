-- Additive Module 2 migration. Run with psql -v ON_ERROR_STOP=1 -f this_file.
-- Docker init runs this on fresh databases; existing databases apply it explicitly.
-- Legacy historical_topics and every existing FK/seed remain unchanged.
BEGIN;

CREATE TABLE IF NOT EXISTS topics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(50) NOT NULL,
    title VARCHAR(200) NOT NULL,
    summary TEXT,
    description TEXT,
    order_index INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_topics_code UNIQUE (code)
);

CREATE TABLE IF NOT EXISTS chapters (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    topic_id UUID NOT NULL REFERENCES topics(id) ON DELETE RESTRICT,
    code VARCHAR(50) NOT NULL,
    title VARCHAR(200) NOT NULL,
    summary TEXT,
    description TEXT,
    order_index INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_chapters_topic_code UNIQUE (topic_id, code)
);
CREATE INDEX IF NOT EXISTS ix_chapters_topic_id ON chapters(topic_id);

CREATE TABLE IF NOT EXISTS lessons (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    chapter_id UUID NOT NULL REFERENCES chapters(id) ON DELETE RESTRICT,
    code VARCHAR(50) NOT NULL,
    title VARCHAR(200) NOT NULL,
    summary TEXT NOT NULL,
    content_markdown TEXT,
    event_date VARCHAR(50),
    location VARCHAR(150),
    coordinate_x DOUBLE PRECISION NOT NULL DEFAULT 0,
    coordinate_y DOUBLE PRECISION NOT NULL DEFAULT 0,
    order_index INTEGER NOT NULL DEFAULT 0,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_lessons_chapter_code UNIQUE (chapter_id, code)
);
CREATE INDEX IF NOT EXISTS ix_lessons_chapter_id ON lessons(chapter_id);

COMMIT;
