"""Module 4: additive CAT persistence; preserve all legacy sessions/interactions."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

revision = '0004_irt_cat'
down_revision = '0003_topic_media_restrict'
branch_labels = None
depends_on = None


def upgrade():
    # No new version/default on existing rows: old +/-0.4 results remain legacy.
    for column in [
        sa.Column('engine_version', sa.String(30)),
        sa.Column('start_request_id', UUID(as_uuid=True)),
        sa.Column('irt_model', sa.String(3)),
        sa.Column('min_questions', sa.Integer()),
        sa.Column('max_questions', sa.Integer()),
        sa.Column('precision_threshold', sa.Float()),
        sa.Column('prior_mean', sa.Float()),
        sa.Column('prior_std', sa.Float()),
        sa.Column('stop_reason', sa.String(30)),
        sa.Column('pending_question_id', UUID(as_uuid=True)),
        sa.Column('pending_snapshot', sa.JSON()),
    ]:
        op.add_column('cat_sessions', column)
    op.create_foreign_key('fk_cat_pending_question', 'cat_sessions', 'questions', ['pending_question_id'], ['id'], ondelete='RESTRICT')
    op.create_index('uq_cat_start_request', 'cat_sessions', ['student_id', 'start_request_id'], unique=True)
    for column in [
        sa.Column('engine_version', sa.String(30)),
        sa.Column('submission_id', UUID(as_uuid=True)),
        sa.Column('posterior_sd', sa.Float()),
        sa.Column('question_snapshot', sa.JSON()),
        sa.Column('response_snapshot', sa.JSON()),
    ]:
        op.add_column('user_interactions', column)
    # Partial indexes allow historical duplicate rows to survive unchanged.
    for name, columns in [('uq_cat_v1_question', ['session_id', 'question_id']), ('uq_cat_v1_step', ['session_id', 'step_number'])]:
        op.create_index(name, 'user_interactions', columns, unique=True, postgresql_where=sa.text('engine_version IS NOT NULL'))
    op.create_index('uq_cat_submission', 'user_interactions', ['session_id', 'submission_id'], unique=True)
    op.add_column('questions', sa.Column('irt_parameter_status', sa.String(20), nullable=False, server_default='ASSUMED'))
    op.add_column('questions', sa.Column('irt_calibration_note', sa.Text()))
    # NOT VALID keeps old rows untouched while checking every new/updated row.
    op.execute("""ALTER TABLE cat_sessions ADD CONSTRAINT chk_cat_v1_config CHECK (
        engine_version IS NULL OR (
          irt_model IS NOT NULL AND min_questions IS NOT NULL AND max_questions IS NOT NULL
          AND precision_threshold IS NOT NULL AND prior_mean IS NOT NULL AND prior_std IS NOT NULL
          AND irt_model IN ('2PL','3PL') AND min_questions >= 1 AND max_questions >= min_questions
          AND max_questions <= 100 AND precision_threshold > 0 AND precision_threshold <= 3
          AND prior_std > 0 AND prior_std <= 3
          AND (stop_reason IS NULL OR stop_reason IN ('PRECISION_REACHED','MAX_QUESTIONS','BANK_EXHAUSTED'))
        )) NOT VALID""")
    op.execute("""ALTER TABLE user_interactions ADD CONSTRAINT chk_cat_v1_posterior CHECK (
        engine_version IS NULL OR (posterior_sd IS NOT NULL AND current_theta_estimate IS NOT NULL
        AND posterior_sd > 0 AND posterior_sd < 'Infinity'::float
        AND current_theta_estimate > '-Infinity'::float AND current_theta_estimate < 'Infinity'::float)
        ) NOT VALID""")


def downgrade():
    raise RuntimeError('Module 4 downgrade is disabled to preserve assessment history.')
