"""Shared eligibility, locking and audit for individual and bulk publication."""
from urllib.parse import urlparse
from fastapi import HTTPException
from sqlalchemy import select,text
from sqlalchemy.orm import selectinload
from src.models.workflows import TeachingDocument,QuestionProvenance,ContentReview
from src.models.question import Question
def source_valid(url):
    p=urlparse(url or '');return p.scheme in ('http','https') and bool(p.netloc)
def document_reason(doc):
    if doc.status=='PUBLISHED':return 'Đã xuất bản'
    if doc.status not in ('PENDING','CLASS_PUBLISHED'):return 'Giáo viên chưa gửi duyệt'
    if not source_valid(doc.source_url):return 'Cần URL nguồn hợp lệ'
    return None
def question_reason(q,document=None,has_document=False):
    if q.review_status=='DELETED':return 'Câu hỏi đã xóa'
    if q.review_status=='APPROVED':return 'Đã duyệt'
    if len((q.explanation or '').strip())<10:return 'Thiếu lời giải đầy đủ'
    if len(q.options)!=4 or sum(bool(o.is_correct) for o in q.options)!=1 or any(not o.content.strip() for o in q.options):return 'Cần bốn phương án và đúng một đáp án'
    if not q.source_reference:return 'Thiếu nguồn kiểm chứng'
    if has_document:
        if not document or document.status!='PUBLISHED' or not source_valid(document.source_url):return 'Cần duyệt tài liệu nguồn trước'
    elif not source_valid(q.source_reference):return 'Cần URL nguồn có thể truy xuất'
    return None
async def decide_document(db,id,user,decision,note):
    doc=await db.scalar(select(TeachingDocument).where(TeachingDocument.id==id).with_for_update().execution_options(populate_existing=True))
    if not doc:raise HTTPException(404,'Không tìm thấy tài liệu')
    if doc.status==decision:return doc,True
    was_class_published=doc.status=='CLASS_PUBLISHED'
    if doc.status not in ('PENDING','PUBLISHED','CLASS_PUBLISHED'):raise HTTPException(409,'Giáo viên chưa gửi duyệt')
    if decision=='PUBLISHED' and document_reason(doc):raise HTTPException(422,document_reason(doc))
    if decision=='PUBLISHED':
        from src.services.library_workspace import configuration
        from src.services.library_path import validate_path
        cfg=await configuration(db,doc)
        page_count=None
        if any(g.get('lessons') for g in cfg['metadata'].get('learning_path',{}).get('groups',[])):
            page_count=await db.scalar(text('SELECT jsonb_array_length(pages) FROM library_manifests WHERE document_id=:id AND source_sha=:sha'),{'id':doc.id,'sha':doc.sha256})
            if page_count is None:raise HTTPException(422,'Mở thiết kế để kiểm tra trang tài liệu trước khi xuất bản')
        await validate_path(db,doc,cfg['metadata'],cfg['activities'],refresh=False,page_count=page_count)
    doc.status=decision;doc.review_note=note
    linked=(await db.execute(select(Question).options(selectinload(Question.options)).join(QuestionProvenance,QuestionProvenance.question_id==Question.id).where(QuestionProvenance.document_id==id).order_by(Question.id).with_for_update())).scalars().all()
    for q in linked:
        if decision=='PUBLISHED' and q.review_status=='TEACHER_APPROVED' and question_reason(q,doc,True) is None:
            q.review_status='APPROVED';q.is_active=True
            db.add(ContentReview(entity_type='QUESTION',entity_id=q.id,reviewer_id=user.id,decision='APPROVED',note=note))
        elif decision=='REJECTED':
            if q.review_status=='APPROVED':q.review_status='TEACHER_APPROVED'
            q.is_active=False
    if decision=='REJECTED':
        if was_class_published:
            from src.services.school import audit
            audit(db,user,'ADMIN_POST_AUDIT_REVOKE',doc.id)
    review=ContentReview(entity_type='DOCUMENT',entity_id=id,reviewer_id=user.id,decision=decision,note=note)
    db.add(review);await db.flush()
    from src.services.notifications import notify
    from src.models.user import User
    owner=await db.get(User,doc.owner_id)
    await notify(db,[doc.owner_id],event_key=f'document-reviewed:{review.id}',kind='DOCUMENT_REVIEWED',
        title='Đã có kết quả duyệt học liệu',body=f'{doc.title} · '+('Đã xuất bản' if decision=='PUBLISHED' else 'Không được chấp nhận / đã thu hồi'),
        entity_type='document',entity_id=id,workspace='ADMIN' if owner.role=='ADMIN' else 'SUBJECT_TEACHER')
    if decision=='PUBLISHED':
        from src.services.notification_events import document_published
        await document_published(db,doc,review.id)
    return doc,False
async def decide_question(db,id,user,approved,note):
    provenance=await db.get(QuestionProvenance,id);doc=None
    if provenance and provenance.document_id:doc=await db.scalar(select(TeachingDocument).where(TeachingDocument.id==provenance.document_id).with_for_update().execution_options(populate_existing=True))
    q=await db.scalar(select(Question).options(selectinload(Question.options)).where(Question.id==id).with_for_update().execution_options(populate_existing=True))
    if not q or q.review_status=='DELETED':raise HTTPException(404,'Không tìm thấy câu hỏi')
    state='APPROVED' if approved else 'REJECTED'
    if q.review_status==state:return q,True
    reason=question_reason(q,doc,bool(provenance and provenance.document_id)) if approved else None
    if reason:raise HTTPException(409 if 'nguồn trước' in reason else 422,reason)
    q.review_status=state;q.is_active=approved
    db.add(ContentReview(entity_type='QUESTION',entity_id=id,reviewer_id=user.id,decision=state,note=note));return q,False


async def retire_question(db, question, user):
    """Remove an item from the bank while preserving referenced assessment data."""
    if question.review_status != 'DELETED':
        question.review_status = 'DELETED'
        question.is_active = False
        from src.services.school import audit
        audit(db, user, 'DELETE_QUESTION', question.id)
    await db.commit()
    return {'deleted': True, 'success': True, 'message': 'Đã xóa câu hỏi khỏi ngân hàng; lịch sử bài làm được giữ nguyên.'}
