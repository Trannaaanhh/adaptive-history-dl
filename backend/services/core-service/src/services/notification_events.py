"""Notifications for existing school workflows; no new business state."""
from uuid import uuid4
from sqlalchemy import select
from sqlalchemy.orm import aliased
from src.models.user import User, Classroom, ClassroomStudent
from src.models.school import ParentLink, SchoolNotice
from src.services.notifications import notify, notify_admins, class_teachers


async def family_event(db, classroom_id, students, *, event_key, title, body):
    guardian = aliased(User)
    rows = (await db.execute(select(ParentLink, User.full_name)
        .join(User, User.id == ParentLink.student_id)
        .join(guardian, guardian.id == ParentLink.parent_id)
        .join(ClassroomStudent, (ClassroomStudent.student_id == ParentLink.student_id) &
              (ClassroomStudent.classroom_id == ParentLink.classroom_id))
        .where(ParentLink.classroom_id == classroom_id, ParentLink.student_id.in_(students),
               ParentLink.status == 'APPROVED', ClassroomStudent.is_active.is_(True),
               guardian.is_active.is_(True), guardian.is_verified.is_(True), guardian.status != 'LOCKED',
               User.is_active.is_(True)))).all()
    for link, name in rows:
        await notify(db, [link.parent_id], event_key=f'family:{event_key}:{link.student_id}',
            kind='FAMILY_UPDATE', title=title, body=f'{name} · {body}',
            entity_type='family_link', entity_id=link.id, workspace='PARENT')


async def assignment_result(db, assignment, student_id, score):
    body = f'{assignment.title} · {score:.1f}%'
    await notify(db, [student_id], event_key=f'graded:{assignment.id}:{student_id}', kind='ASSIGNMENT_GRADED',
        title='Bài tập đã có kết quả', body=body, entity_type='assignment', entity_id=assignment.id, workspace='STUDENT')
    await family_event(db, assignment.classroom_id, [student_id], event_key=f'graded:{assignment.id}',
        title='Con đã có kết quả bài tập', body=body)


async def classroom_notice(db, notice):
    await db.flush()
    query = select(ClassroomStudent.student_id).where(ClassroomStudent.classroom_id == notice.classroom_id,
                                                      ClassroomStudent.is_active.is_(True))
    if notice.target_student_ids is not None: query = query.where(ClassroomStudent.student_id.in_(notice.target_student_ids))
    elif notice.student_id: query = query.where(ClassroomStudent.student_id == notice.student_id)
    students = (await db.scalars(query)).all()
    await notify(db, students, event_key=f'notice:{notice.id}', kind='CLASS_NOTICE', title=notice.title,
        body=notice.body, entity_type='school_notice', entity_id=notice.id, workspace='STUDENT')
    from src.services.family_mail import queue_notice_mail,recipient_links
    links=await recipient_links(db,notice.classroom_id,students)
    await notify(db,[link.parent_id for link,_ in links],event_key=f'family-notice:{notice.id}',kind='CLASS_NOTICE',
        title=notice.title,body=notice.body,entity_type='family_notice',entity_id=notice.id,workspace='PARENT')
    return await queue_notice_mail(db,notice,students,links)


async def document_published(db, document, review_id):
    rows = (await db.execute(select(Classroom.id, ClassroomStudent.student_id)
        .join(ClassroomStudent, ClassroomStudent.classroom_id == Classroom.id)
        .where(Classroom.grade == document.grade, Classroom.textbook == document.textbook,
               ClassroomStudent.is_active.is_(True)))).all()
    await notify(db, [student for _, student in rows], event_key=f'published:{review_id}',
        kind='DOCUMENT_PUBLISHED', title='Có học liệu mới cho lớp', body=document.title,
        entity_type='student_document', entity_id=document.id, workspace='STUDENT')


async def account_changed(db, account, actor, event_id=None):
    await notify_admins(db, event_key=f'account:{event_id or uuid4()}', kind='ACCOUNT_CHANGED',
        title='Tài khoản hoặc quyền đã thay đổi', body=f'{account.full_name} · {account.role} · {account.status}',
        entity_type='admin_account', entity_id=account.id)

async def peer_requested(db,row):
    await db.flush()
    from src.models.school import StaffAssignment
    recipients=(await db.scalars(select(StaffAssignment.user_id).join(Classroom,Classroom.id==StaffAssignment.classroom_id).where(StaffAssignment.classroom_id==row.classroom_id,StaffAssignment.role_scope=='HEAD_OF_DEPARTMENT',StaffAssignment.is_active.is_(True),StaffAssignment.academic_year==Classroom.school_year,StaffAssignment.user_id!=row.owner_id))).all()
    await notify(db,recipients,event_key=f'shared-review:{row.id}',kind='REVIEW_REQUESTED',title='Đề dùng chung đang chờ thẩm định',body='Giáo viên đã gửi phiên bản đề để đối chiếu nguồn.',entity_type='peer_review',entity_id=row.id,workspace='HEAD_OF_DEPARTMENT')

async def peer_decided(db,row):
    await notify(db,[row.owner_id],event_key=f'shared-reviewed:{row.id}',kind='PEER_REVIEWED',title='Đề dùng chung đã có kết quả thẩm định',body=row.review_note or row.status,entity_type='shared_draft',entity_id=row.draft_id,workspace='SUBJECT_TEACHER')

async def family_link_requested(db,row):
    await db.flush()
    from src.models.school import StaffAssignment
    from src.services.feature_access import config,feature_enabled
    policy=await config(db)
    from src.services.workspace_grants import delegated_review_recipients
    delegated=await delegated_review_recipients(db,row.classroom_id)
    for scope in ('HOMEROOM_TEACHER','SUBJECT_TEACHER'):
        if not feature_enabled(policy['rules'],scope,'parent_link_review'):continue
        recipients=(await db.scalars(select(StaffAssignment.user_id).join(Classroom,Classroom.id==StaffAssignment.classroom_id).where(StaffAssignment.classroom_id==row.classroom_id,StaffAssignment.role_scope==scope,StaffAssignment.is_active.is_(True),StaffAssignment.academic_year==Classroom.school_year))).all()
        delegated.setdefault(scope,set()).update(recipients)
    for scope,recipients in delegated.items():
        if not feature_enabled(policy['rules'],scope,'parent_link_review'):continue
        await notify(db,recipients,event_key=f'parent-link-request:{row.id}:{scope}:{uuid4()}',kind='REVIEW_REQUESTED',title='Liên kết phụ huynh đang chờ xác minh',body='Đối chiếu thông tin gia đình trước khi cấp quyền xem dữ liệu.',entity_type='parent_link',entity_id=row.id,workspace=scope)


async def family_link_decided(db,row):
    await notify(db,[row.parent_id],event_key=f'parent-link-result:{row.id}:{row.status}:{uuid4()}',kind='FAMILY_UPDATE',title='Liên kết gia đình đã được cập nhật',body=row.review_note or row.status,entity_type='family_request',entity_id=row.id,workspace='PARENT')

    from src.services.family_mail import queue_mail
    parent = await db.get(User,row.parent_id)
    if parent and parent.is_active and parent.is_verified and parent.status != 'LOCKED':
        await queue_mail(db,event_key=f'parent-link-result:{row.id}:{row.status}:{uuid4()}',
            user=parent,entity_type='family_request',entity_id=row.id,expected_status=row.status,
            title='Liên kết gia đình đã được cập nhật',body={'APPROVED':'Yêu cầu liên kết đã được duyệt.',
                'REJECTED':'Yêu cầu liên kết chưa được chấp thuận.', 'REVOKED':'Quyền liên kết đã được thu hồi.'}.get(row.status,row.status))
