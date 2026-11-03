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
    if notice.student_id: query = query.where(ClassroomStudent.student_id == notice.student_id)
    students = (await db.scalars(query)).all()
    await notify(db, students, event_key=f'notice:{notice.id}', kind='CLASS_NOTICE', title=notice.title,
        body=notice.body, entity_type='school_notice', entity_id=notice.id, workspace='STUDENT')
    await family_event(db, notice.classroom_id, students, event_key=f'notice:{notice.id}',
        title=notice.title, body=notice.body)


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
