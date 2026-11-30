"""No commits or broker calls here: inbox rows share the caller's transaction.

Other requests cannot observe a notification until the business transaction
commits. A failed transaction rolls back both. Unique keys handle concurrent
redelivery without aborting the surrounding business transaction.
"""
from uuid import uuid4
import logging
from fastapi import HTTPException
from sqlalchemy import select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.dialects.postgresql import insert
from src.models.notification import Notification, NotificationDelivery
from src.models.user import User, Classroom, ClassroomStudent
from src.models.school import StaffAssignment, ClassJoinRequest
from src.models.assignment import LearningAssignment, AssignmentTarget
from src.models.workflows import TeachingDocument, AssignmentQuiz
from src.models.question import Question
from src.services.school import owned_class
from src.services.workspaces import validate_workspace
from src.services.feature_access import config

logger = logging.getLogger(__name__)
DELIVER_SQL = """
WITH pending AS (
  SELECT * FROM notification_deliveries WHERE delivered_at IS NULL
    AND (CAST(:event_key AS varchar) IS NULL OR event_key=:event_key)
  ORDER BY created_at,id LIMIT 500 FOR UPDATE SKIP LOCKED
), inserted AS (
  INSERT INTO notifications(id,recipient_id,event_key,kind,title,body,entity_type,entity_id,workspace,created_at)
  SELECT id,recipient_id,event_key,kind,title,body,entity_type,entity_id,workspace,created_at FROM pending
  ON CONFLICT ON CONSTRAINT uq_notification_recipient_event DO NOTHING RETURNING id
)
UPDATE notification_deliveries SET delivered_at=now() WHERE id IN (SELECT id FROM pending)
"""


async def notify(db, recipients, *, event_key, kind, title, body, entity_type, entity_id, workspace):
    recipients = sorted(set(recipients), key=str)
    await db.flush()
    # Bound SQL parameters and memory for class-wide/admin fan-out.
    for start in range(0, len(recipients), 500):
        roles = {'STUDENT':['STUDENT'],'ADMIN':['ADMIN'],'PARENT':['PARENT','TEACHER','ADMIN']}.get(workspace,['TEACHER'])
        eligible = (await db.scalars(select(User.id).where(User.id.in_(recipients[start:start+500]),
            User.role.in_(roles),User.is_active.is_(True),User.is_verified.is_(True),User.status!='LOCKED'))).all()
        rows = [dict(id=uuid4(), recipient_id=recipient, event_key=event_key, kind=kind,
                     title=title[:200], body=body, entity_type=entity_type,
                     entity_id=entity_id, workspace=workspace) for recipient in eligible]
        if not rows:continue
        await db.execute(insert(NotificationDelivery).values(rows).on_conflict_do_nothing(
            constraint='uq_notification_delivery_event'))
        try:
            # Failed inbox delivery rolls back only this savepoint. The durable
            # intent and the business event still commit together and Beat retries.
            async with db.begin_nested():
                await db.execute(text(DELIVER_SQL), {'event_key': event_key})
        except SQLAlchemyError:
            logger.warning('Inbox delivery deferred to notification outbox worker')


async def notify_admins(db, **event):
    await db.flush()
    recipients = (await db.scalars(select(User.id).where(
        User.role == 'ADMIN', User.is_active.is_(True), User.status != 'LOCKED', User.is_verified.is_(True)))).all()
    await notify(db, recipients, workspace='ADMIN', **event)


async def class_teachers(db, classroom_id):
    return (await db.scalars(select(User.id).join(StaffAssignment, StaffAssignment.user_id == User.id)
        .join(Classroom, Classroom.id == StaffAssignment.classroom_id).where(
            Classroom.id == classroom_id, StaffAssignment.is_active.is_(True),
            StaffAssignment.academic_year == Classroom.school_year,
            StaffAssignment.role_scope == 'SUBJECT_TEACHER', User.role == 'TEACHER',
            User.is_active.is_(True), User.status != 'LOCKED'))).all()


async def assignment_created(db, assignment, student_ids):
    await notify(db, student_ids, event_key=f'assignment:{assignment.id}', kind='ASSIGNMENT_CREATED',
        title='Bạn có bài tập mới', body=assignment.title, entity_type='assignment',
        entity_id=assignment.id, workspace='STUDENT')
    from src.services.notification_events import family_event
    await family_event(db, assignment.classroom_id, student_ids, event_key=f'assignment:{assignment.id}',
        title='Con có bài tập mới', body=assignment.title)


async def assignment_submitted(db, assignment_id, student_id):
    assignment = await db.get(LearningAssignment, assignment_id)
    await notify(db, await class_teachers(db, assignment.classroom_id),
        event_key=f'submission:{assignment_id}:{student_id}', kind='ASSIGNMENT_SUBMITTED',
        title='Có bài tập đã nộp', body=assignment.title, entity_type='assignment',
        entity_id=assignment_id, workspace='SUBJECT_TEACHER')


async def student_enrolled(db, room, student_id, event_id):
    await notify(db, [student_id], event_key=f'enrollment:{event_id}', kind='CLASS_ENROLLED',
        title='Bạn đã được thêm vào lớp', body=room.name, entity_type='classroom',
        entity_id=room.id, workspace='STUDENT')


async def staff_assigned(db, item, room):
    await db.flush()
    await notify(db, [item.user_id], event_key=f'staff:{item.id}', kind='STAFF_ASSIGNED',
        title='Bạn được phân công lớp học', body=f'{room.name} · {item.academic_year}',
        entity_type='staff_assignment', entity_id=item.id, workspace='SUBJECT_TEACHER')
    await notify_admins(db, event_key=f'admin-staff:{item.id}', kind='STAFF_CHANGED',
        title='Đã cập nhật phân công lớp', body=f'{room.name} · {item.role_scope} · {item.academic_year}',
        entity_type='admin_staff', entity_id=item.id)


async def resolve_target(db, user, notification):
    """Resolve only allowlisted destinations, rechecking CURRENT permissions."""
    scope = 'SUBJECT_TEACHER' if notification.workspace=='HOMEROOM_TEACHER' else notification.workspace
    await validate_workspace(db, user, scope)
    params = {}
    feature = None
    kind, id = notification.entity_type, notification.entity_id
    if kind == 'family_link':
        from src.api.v1.workspaces import child_link
        from src.models.school import ParentLink
        link = await db.get(ParentLink, id)
        if scope != 'PARENT' or not link or link.parent_id != user.id: raise HTTPException(404, 'Liên kết không còn hợp lệ')
        await child_link(db, user, link.student_id)
        tab, feature = 'dashboard', 'family'
        params = {'studentId': str(link.student_id)}
    elif kind == 'family_notice':
        from src.models.school import SchoolNotice,ParentLink
        from src.services.family_mail import notice_targets
        notice=await db.get(SchoolNotice,id)
        if scope!='PARENT' or not notice:raise HTTPException(404,'Không có quyền xem thông báo gia đình')
        links=(await db.scalars(select(ParentLink).join(ClassroomStudent,
            (ClassroomStudent.classroom_id==ParentLink.classroom_id)&(ClassroomStudent.student_id==ParentLink.student_id))
            .where(ParentLink.parent_id==user.id,ParentLink.classroom_id==notice.classroom_id,
                   ParentLink.status=='APPROVED',ClassroomStudent.is_active.is_(True)))).all()
        link=next((l for l in links if notice_targets(notice,l.student_id)),None)
        if link is None:raise HTTPException(404,'Liên kết gia đình không còn hợp lệ')
        tab,feature='parent-notices','family'
        params={'studentId':str(link.student_id)}
    elif kind == 'school_notice':
        from src.models.school import SchoolNotice
        notice = await db.get(SchoolNotice, id)
        member = await db.scalar(select(ClassroomStudent.id).where(
            ClassroomStudent.student_id == user.id, ClassroomStudent.classroom_id == notice.classroom_id,
            ClassroomStudent.is_active.is_(True))) if notice else None
        from src.services.family_mail import notice_targets
        if scope != 'STUDENT' or not member or not notice_targets(notice,user.id):
            raise HTTPException(404, 'Không có quyền xem thông báo lớp')
        tab, feature = 'notifications', 'student'
        params = {'notificationId': str(notification.id)}
    elif kind == 'student_document':
        doc = await db.get(TeachingDocument, id)
        member = await db.scalar(select(ClassroomStudent.id).join(Classroom).where(
            ClassroomStudent.student_id == user.id, ClassroomStudent.is_active.is_(True),
            Classroom.grade == doc.grade, Classroom.textbook == doc.textbook)) if doc else None
        if scope != 'STUDENT' or not member or doc.status != 'PUBLISHED' or not doc.source_url or not doc.usage_rights:
            raise HTTPException(404, 'Học liệu không còn thuộc phạm vi truy cập')
        tab, feature = 'library', 'student'
        params = {'document': str(id), 'grade': str(doc.grade), 'textbook': doc.textbook}
    elif kind in ('admin_account', 'admin_staff', 'admin_policy', 'teacher_request', 'audit'):
        if scope != 'ADMIN' or user.role != 'ADMIN': raise HTTPException(403, 'Cần quyền quản trị')
        tab, feature = {'admin_account': ('users', 'users'), 'admin_staff': ('staff-duties', 'classrooms'),
                        'admin_policy': ('role-permissions', None), 'teacher_request': ('teacher-requests', 'users'), 'audit': ('audit', 'operations')}[kind]
        params = {'notificationId': str(notification.id)}
    elif kind == 'assignment':
        a = await db.get(LearningAssignment, id)
        if not a: raise HTTPException(404, 'Bài tập không còn tồn tại')
        if scope == 'STUDENT':
            target = await db.scalar(select(AssignmentTarget.id).where(
                AssignmentTarget.assignment_id == id, AssignmentTarget.student_id == user.id))
            member = await db.scalar(select(ClassroomStudent.id).where(
                ClassroomStudent.classroom_id == a.classroom_id, ClassroomStudent.student_id == user.id,
                ClassroomStudent.is_active.is_(True)))
            if not target or not member: raise HTTPException(404, 'Bạn không còn được giao bài này')
        elif scope == 'SUBJECT_TEACHER':
            await owned_class(db, user, a.classroom_id)
        else: raise HTTPException(403, 'Không có quyền mở bài tập')
        tab, feature = 'assignments', 'assignments'
        key = 'assignmentId' if await db.get(AssignmentQuiz, id) else 'assignmentInfoId'
        params = {key: str(id), 'classroomId': str(a.classroom_id)}
    elif kind in ('classroom', 'join_request'):
        request = await db.get(ClassJoinRequest, id) if kind == 'join_request' else None
        room_id = request.classroom_id if request else id
        room = await db.get(Classroom, room_id)
        if not room or (kind == 'join_request' and request is None): raise HTTPException(404, 'Lớp không còn tồn tại')
        if scope == 'STUDENT' and kind == 'join_request' and request.student_id == user.id:
            tab = 'my-classes'
        elif scope == 'STUDENT' and kind == 'classroom':
            member = await db.scalar(select(ClassroomStudent.id).where(
                ClassroomStudent.classroom_id == room.id, ClassroomStudent.student_id == user.id,
                ClassroomStudent.is_active.is_(True)))
            if not member: raise HTTPException(404, 'Bạn không còn thuộc lớp này')
            tab = 'my-classes'
        elif scope == 'SUBJECT_TEACHER':
            await owned_class(db, user, room.id)
            tab, feature = 'classes', 'reports'
        else: raise HTTPException(403, 'Không có quyền mở lớp')
        params = {'classroomId': str(room.id)}
        if request: params['requestId'] = str(request.id)
    elif kind == 'library_attempt':
        attempt = (await db.execute(text('SELECT classroom_id,document_id,student_id FROM library_attempts WHERE id=:id'), {'id': id})).mappings().first()
        if not attempt or not attempt['classroom_id']:
            raise HTTPException(404, 'Không tìm thấy bài nộp')
        if scope == 'STUDENT' and attempt['student_id'] == user.id:
            member = await db.scalar(select(ClassroomStudent.id).where(ClassroomStudent.student_id == user.id,
                ClassroomStudent.classroom_id == attempt['classroom_id'], ClassroomStudent.is_active.is_(True)))
            doc = await db.get(TeachingDocument, attempt['document_id'])
            if not member or not doc or doc.status != 'PUBLISHED': raise HTTPException(404, 'Nguồn hoặc lớp không còn truy cập được')
            tab, feature = 'library', 'student'
            params = {'document': str(doc.id), 'grade': str(doc.grade), 'textbook': doc.textbook}
        elif scope == 'SUBJECT_TEACHER':
            await owned_class(db, user, attempt['classroom_id'])
            tab, feature = 'ai-assistant', 'reports'
            params = {'attemptId': str(id), 'documentId': str(attempt['document_id']), 'classroomId': str(attempt['classroom_id'])}
        else: raise HTTPException(404, 'Không có quyền mở bài nộp')
        if scope == 'SUBJECT_TEACHER' and (await config(db))['rules'].get(scope, {}).get('documents', True) is False:
            raise HTTPException(403, 'Chức năng học liệu đã bị tắt')
    elif kind in ('document', 'question'):
        obj = await db.get(TeachingDocument if kind == 'document' else Question, id)
        if not obj: raise HTTPException(404, 'Học liệu không còn tồn tại')
        if scope == 'ADMIN':
            tab, feature = 'content-review', 'publication'
        elif scope == 'SUBJECT_TEACHER' and (obj.owner_id if kind == 'document' else obj.created_by) == user.id:
            tab, feature = ('ai-assistant', 'documents') if kind == 'document' else ('questions', 'questions')
        else: raise HTTPException(404, 'Bạn không có quyền xem học liệu này')
        params = {f'{kind}Id': str(id)}
    elif kind=='parent_link':
        from src.models.school import ParentLink
        from src.services.workspaces import parent_review_scope,parent_review_room
        await parent_review_scope(db,user,scope)
        obj=await db.get(ParentLink,id)
        if not obj:raise HTTPException(404,'Không tìm thấy nhiệm vụ')
        await parent_review_room(db,user,scope,obj.classroom_id)
        tab,feature='parent-link-reviews','parent_link_review'
        params={'requestId':str(id),'classroomId':str(obj.classroom_id)}
    elif kind=='peer_review':
        from src.models.school import PeerReview
        obj=await db.get(PeerReview,id)
        if not obj or scope!='ADMIN' or user.role!='ADMIN':raise HTTPException(404,'Không tìm thấy nhiệm vụ')
        tab,feature='content-review-shared','publication'
        params={'requestId':str(id)}
    elif kind=='shared_draft':
        from src.models.workflows import QuizDraft
        obj=await db.get(QuizDraft,id)
        if not obj or obj.owner_id!=user.id or scope!='SUBJECT_TEACHER':raise HTTPException(404,'Không tìm thấy bản thảo của bạn')
        tab,feature='shared-drafts','shared_drafts';params={'requestId':str(id)}
    elif kind=='family_request':
        from src.models.school import ParentLink
        obj=await db.get(ParentLink,id)
        if not obj or obj.parent_id!=user.id or scope!='PARENT':raise HTTPException(404,'Không tìm thấy yêu cầu của bạn')
        tab,feature='dashboard','family';params={'requestId':str(id)}
    elif kind == 'staff_assignment':
        item = await db.get(StaffAssignment, id)
        room = await db.get(Classroom, item.classroom_id) if item else None
        if not item or not room or item.user_id != user.id or not item.is_active or item.academic_year != room.school_year:
            raise HTTPException(404, 'Phân công không còn hiệu lực')
        if scope != 'SUBJECT_TEACHER':raise HTTPException(404,'Phân công không còn hiệu lực')
        tab,feature = ('homeroom-students','homeroom') if item.role_scope=='HOMEROOM_TEACHER' else ('classes','reports')
        params = {'classroomId': str(room.id)}
    else:
        raise HTTPException(404, 'Không có đích điều hướng hợp lệ')
    from src.services.feature_access import feature_enabled
    if feature and not feature_enabled((await config(db))['rules'],scope,feature):
        raise HTTPException(403, 'Chức năng này đã bị tắt cho vai trò của bạn')
    return {'workspace': scope, 'tab': tab, 'params': params}
