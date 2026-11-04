"""Join the interaction-batch branch with the current application schema.

Do not rewrite applied revisions: accept both historical manual-finish labels.
"""
from alembic import op

revision = '0025_merge_interaction_workflows'
down_revision = ('0006_interaction_batches', '0024_class_code_length')
branch_labels = None
depends_on = None


def upgrade():
    op.execute('ALTER TABLE cat_sessions DROP CONSTRAINT IF EXISTS chk_cat_v1_config')
    op.execute("""ALTER TABLE cat_sessions ADD CONSTRAINT chk_cat_v1_config CHECK (
        engine_version IS NULL OR (
          irt_model IS NOT NULL AND min_questions IS NOT NULL AND max_questions IS NOT NULL
          AND precision_threshold IS NOT NULL AND prior_mean IS NOT NULL AND prior_std IS NOT NULL
          AND irt_model IN ('2PL','3PL') AND min_questions >= 1 AND max_questions >= min_questions
          AND max_questions <= 100 AND precision_threshold > 0 AND precision_threshold <= 3
          AND prior_std > 0 AND prior_std <= 3
          AND (stop_reason IS NULL OR stop_reason IN (
            'PRECISION_REACHED','MAX_QUESTIONS','BANK_EXHAUSTED','USER_FINISHED','MANUAL_FINISH'))
        )) NOT VALID""")


def downgrade():
    raise RuntimeError('Merge downgrade is disabled to preserve historical CAT sessions.')
