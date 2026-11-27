"""The single publication rule used by student-facing question selectors."""
from sqlalchemy import and_, exists, or_, select, update
from src.models.question import Question
from src.models.workflows import QuestionProvenance, TeachingDocument, QuizBattle
from src.models.school import PeerReview


def available_question(owner_id=None):
    provenance = exists(select(QuestionProvenance.question_id).where(
        QuestionProvenance.question_id == Question.id).correlate(Question))
    published_source = exists(select(QuestionProvenance.question_id).join(
        TeachingDocument, TeachingDocument.id == QuestionProvenance.document_id).where(
        QuestionProvenance.question_id == Question.id,
        TeachingDocument.status == 'PUBLISHED',
        TeachingDocument.source_url.is_not(None), TeachingDocument.source_url != '',
        TeachingDocument.usage_rights.is_not(None), TeachingDocument.usage_rights != '',
        or_(QuestionProvenance.shared_review_id.is_(None),exists(select(PeerReview.id).where(PeerReview.id==QuestionProvenance.shared_review_id,PeerReview.status=='APPROVED'))),
    ).correlate(Question))
    approved_shared = exists(select(QuestionProvenance.question_id).join(PeerReview,PeerReview.id==QuestionProvenance.shared_review_id).where(
        QuestionProvenance.question_id==Question.id,PeerReview.status=='APPROVED').correlate(Question))
    scope=or_(Question.usage_scope=='LEGACY',and_(Question.usage_scope=='DEPARTMENT',approved_shared))
    if owner_id is not None:
        fast_track_source = exists(select(QuestionProvenance.question_id).join(
            TeachingDocument, TeachingDocument.id == QuestionProvenance.document_id).where(
            QuestionProvenance.question_id == Question.id,
            TeachingDocument.status == 'CLASS_PUBLISHED',
            TeachingDocument.owner_id == owner_id,
            QuestionProvenance.shared_review_id.is_(None),
        ).correlate(Question))
        scope=or_(scope,and_(Question.usage_scope=='CLASS_PRIVATE',Question.created_by==owner_id))
        source_ok=or_(~provenance, published_source, and_(Question.usage_scope=='CLASS_PRIVATE',Question.created_by==owner_id,fast_track_source))
    else:
        source_ok=or_(~provenance, published_source)
    return and_(scope,Question.is_active.is_(True), Question.review_status == 'APPROVED', source_ok)


async def cancel_withdrawn_battles(db, question_ids):
    if not question_ids:return
    await db.execute(update(QuizBattle).where(QuizBattle.status.in_(['WAITING','PLAYING']),or_(
        *(QuizBattle.questions.contains([{'id':str(id)}]) for id in question_ids)
    )).values(status='CANCELLED'))
