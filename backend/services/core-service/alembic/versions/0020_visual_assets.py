"""Versioned visual retrieval assets independent of KT and legacy artifacts."""
from alembic import op
revision='0020_visual_assets'
down_revision='0019_registration_channels'
branch_labels=None
depends_on=None

def upgrade():
    op.execute("""
    CREATE TABLE visual_assets (
      id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES users(id),
      relative_path text NOT NULL, sha256 varchar(64) NOT NULL UNIQUE,
      group_id text NOT NULL, title text NOT NULL DEFAULT '', description text NOT NULL DEFAULT '',
      source_url text NOT NULL DEFAULT '', usage_rights text NOT NULL DEFAULT '',
      metadata_verified boolean NOT NULL DEFAULT false,
      status varchar(16) NOT NULL DEFAULT 'PRIVATE' CHECK(status IN ('PRIVATE','PENDING','APPROVED','REVOKED')),
      provenance jsonb NOT NULL DEFAULT '[]', review_note text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE visual_asset_curriculum_links (
      id uuid PRIMARY KEY, asset_id uuid NOT NULL REFERENCES visual_assets(id) ON DELETE CASCADE,
      grade integer NOT NULL CHECK(grade BETWEEN 6 AND 12), textbook text NOT NULL DEFAULT '',
      label text NOT NULL, topic_id uuid REFERENCES historical_topics(id),
      UNIQUE(asset_id,grade,textbook,label)
    );
    CREATE TABLE visual_asset_embeddings (
      asset_id uuid NOT NULL REFERENCES visual_assets(id) ON DELETE CASCADE,
      model_version text NOT NULL, index_version text NOT NULL, embedding vector(768) NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(asset_id,model_version,index_version)
    );
    CREATE INDEX visual_embedding_hnsw ON visual_asset_embeddings USING hnsw (embedding vector_cosine_ops);
    CREATE INDEX visual_asset_status ON visual_assets(status);
    """)

def downgrade():
    raise RuntimeError('Visual assets must be backed up before any destructive rollback')
