"""Add document review, reading and quiz workflows without seeding content."""
from alembic import op
from sqlalchemy import CheckConstraint
import sqlalchemy as sa
revision = '0006_learning_workflows'
down_revision = '0005_interaction_encoding'
branch_labels = None
depends_on = None

def upgrade():
    from src.models import workflows as w
    for model in (w.TeachingDocument, w.QuizDraft, w.QuestionProvenance, w.ReadingHighlight,
                  w.Flashcard, w.AssignmentQuiz, w.AssignmentAnswer, w.QuizBattle, w.BattleRating, w.CampaignEvent):
        model.__table__.create(op.get_bind())
    op.create_check_constraint('ck_document_grade', 'teaching_documents', 'grade BETWEEN 6 AND 12')
    op.create_check_constraint('ck_question_grade', 'question_provenance', 'grade BETWEEN 6 AND 12')
    op.create_check_constraint('ck_highlight_offsets', 'reading_highlights', 'start_offset >= 0 AND end_offset > start_offset')

def downgrade():
    raise RuntimeError('Destructive downgrade is disabled; restore a reviewed backup instead.')
