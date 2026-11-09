"""External visual-image references; never store image bytes in PostgreSQL."""
from alembic import op

revision = '0026_visual_cloud_storage'
down_revision = '0025_merge_interaction_workflows'
branch_labels = None
depends_on = None


def upgrade():
    op.execute("""ALTER TABLE visual_assets
        ADD COLUMN IF NOT EXISTS storage_provider varchar(16) NOT NULL DEFAULT 'LOCAL',
        ADD COLUMN IF NOT EXISTS storage_metadata jsonb NOT NULL DEFAULT '{}'::jsonb;
        DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='visual_assets'::regclass AND conname='visual_storage_provider_check') THEN ALTER TABLE visual_assets ADD CONSTRAINT visual_storage_provider_check
        CHECK (storage_provider IN ('LOCAL','CLOUDINARY')); END IF; END $$;
        DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='visual_assets'::regclass AND conname='visual_cloud_reference_check') THEN ALTER TABLE visual_assets ADD CONSTRAINT visual_cloud_reference_check
        CHECK (storage_provider='LOCAL' OR (jsonb_typeof(storage_metadata)='object'
          AND storage_metadata ?& ARRAY['cloud_name','asset_id','public_id','version','format','resource_type','delivery_type','sha256'])); END IF; END $$;
    """)


def downgrade():
    raise RuntimeError('Cloud image references must be exported before any destructive rollback')
