"""Manual CAT finish and additive interaction encoding persistence."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

revision = '0005_interaction_encoding'
down_revision = '0004_irt_cat'
branch_labels = None
depends_on = None


def upgrade():
    # Do not infer/backfill concepts for historical logs from mutable questions.
    op.add_column('user_interactions', sa.Column('concept_id', UUID(as_uuid=True)))
    op.create_index('ix_interaction_student_order', 'user_interactions', ['student_id', 'id'])
    op.create_table('concept_indices',
        sa.Column('index', sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column('concept_id', UUID(as_uuid=True), nullable=False, unique=True),
        sa.Column('mapping_version', sa.Integer(), nullable=False, server_default='1'),
        sa.CheckConstraint('index > 0', name='chk_concept_index_positive'))
    op.create_table('interaction_encoding_states',
        sa.Column('student_id', UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('requested_through', sa.BigInteger(), nullable=False, server_default='0'),
        sa.Column('encoded_through', sa.BigInteger(), nullable=False, server_default='0'),
        sa.Column('encoding_version', sa.Integer(), nullable=False, server_default='1'),
        sa.Column('sequence_length', sa.Integer(), nullable=False, server_default='200'),
        sa.Column('status', sa.String(20), nullable=False, server_default='PENDING'),
        sa.Column('artifact_path', sa.String(500)),
        sa.Column('last_task_id', sa.String(100)),
        sa.Column('failures', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('last_error', sa.String(100)),
        sa.Column('next_attempt_at', sa.DateTime(timezone=True)),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()))
    op.drop_constraint('chk_cat_v1_config', 'cat_sessions', type_='check')
    op.execute("""ALTER TABLE cat_sessions ADD CONSTRAINT chk_cat_v1_config CHECK (
        engine_version IS NULL OR (
          irt_model IS NOT NULL AND min_questions IS NOT NULL AND max_questions IS NOT NULL
          AND precision_threshold IS NOT NULL AND prior_mean IS NOT NULL AND prior_std IS NOT NULL
          AND irt_model IN ('2PL','3PL') AND min_questions >= 1 AND max_questions >= min_questions
          AND max_questions <= 100 AND precision_threshold > 0 AND precision_threshold <= 3
          AND prior_std > 0 AND prior_std <= 3
          AND (stop_reason IS NULL OR stop_reason IN
            ('PRECISION_REACHED','MAX_QUESTIONS','BANK_EXHAUSTED','USER_FINISHED'))
        )) NOT VALID""")


def downgrade():
    raise RuntimeError('Downgrade is disabled to preserve interaction history.')
