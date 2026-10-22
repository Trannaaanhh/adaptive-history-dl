-- Additive graph storage for curriculum Topics. Legacy historical_topics and
-- topic_relations remain unchanged.
BEGIN;

ALTER TABLE topics
    ADD COLUMN IF NOT EXISTS coordinate_x DOUBLE PRECISION NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS coordinate_y DOUBLE PRECISION NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS curriculum_topic_relations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source_topic_id UUID NOT NULL REFERENCES topics(id) ON DELETE RESTRICT,
    target_topic_id UUID NOT NULL REFERENCES topics(id) ON DELETE RESTRICT,
    relation_type VARCHAR(50) NOT NULL DEFAULT 'PREREQUISITE',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_curriculum_topic_relation UNIQUE (source_topic_id, target_topic_id),
    CONSTRAINT chk_curriculum_topic_relation_no_self_loop CHECK (source_topic_id <> target_topic_id),
    CONSTRAINT chk_curriculum_topic_relation_type CHECK (relation_type = 'PREREQUISITE')
);

CREATE INDEX IF NOT EXISTS ix_curriculum_topic_relations_source_topic_id
    ON curriculum_topic_relations(source_topic_id);
CREATE INDEX IF NOT EXISTS ix_curriculum_topic_relations_target_topic_id
    ON curriculum_topic_relations(target_topic_id);

COMMIT;
