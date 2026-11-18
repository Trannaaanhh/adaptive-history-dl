from alembic import op
import sqlalchemy as sa

revision = '0039_personal_notebook_groups'
down_revision = '0038_personal_flashcard_decks'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'student_notebook_groups',
        sa.Column('id', sa.Uuid(), primary_key=True),
        sa.Column('student_id', sa.Uuid(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('title', sa.String(120), nullable=False),
    )
    op.create_index('ix_student_notebook_groups_student_id', 'student_notebook_groups', ['student_id'])
    op.add_column('student_notebook_notes', sa.Column('group_id', sa.Uuid(), nullable=True))
    op.create_foreign_key('fk_notebook_note_group', 'student_notebook_notes', 'student_notebook_groups', ['group_id'], ['id'], ondelete='SET NULL')
    op.create_index('ix_student_notebook_notes_group_id', 'student_notebook_notes', ['group_id'])


def downgrade():
    raise RuntimeError('Downgrading would remove personal notebook groups and their membership.')
