from alembic import op
import sqlalchemy as sa

revision = '0038_personal_flashcard_decks'
down_revision = '0036_learning_path'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'study_flashcard_decks',
        sa.Column('id', sa.Uuid(), primary_key=True),
        sa.Column('student_id', sa.Uuid(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('title', sa.String(120), nullable=False),
    )
    op.create_index('ix_study_flashcard_decks_student_id', 'study_flashcard_decks', ['student_id'])
    op.add_column('study_flashcards', sa.Column('deck_id', sa.Uuid(), nullable=True))
    op.create_foreign_key('fk_study_flashcards_deck', 'study_flashcards', 'study_flashcard_decks', ['deck_id'], ['id'], ondelete='SET NULL')
    op.create_index('ix_study_flashcards_deck_id', 'study_flashcards', ['deck_id'])


def downgrade():
    raise RuntimeError('Downgrading would remove personal card decks and their membership.')
