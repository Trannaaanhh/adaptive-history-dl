"""Populate local existing accounts' inboxes from their assignments and demo notices.

Run explicitly in core-service. Preserves accounts, passwords and read states;
stable event keys make reruns safe. Demo documents remain unpublished.
"""
import asyncio
import hashlib
import json
import sys
from pathlib import Path
from uuid import uuid5, NAMESPACE_URL

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'services/core-service'))
from sqlalchemy import select
import src.models
from src.core.database import AsyncSessionLocal, engine
from src.models.user import User, Classroom, ClassroomStudent
from src.models.assignment import LearningAssignment, AssignmentTarget
from src.models.school import SchoolNotice, StaffAssignment
from src.models.knowledge import HistoricalTopic
from src.models.workflows import TeachingDocument
from src.models.notification import Notification
from src.services.notifications import notify, resolve_target, assignment_created, assignment_submitted, staff_assigned
from src.services.notification_events import classroom_notice


def ident(key):
    return uuid5(NAMESPACE_URL, 'adaptive-history:existing-inbox:v1:' + key)


async def main():
    async with AsyncSessionLocal() as db:
        async with db.begin():
            users = (await db.scalars(select(User).where(~User.username.like('demo_%')))).all()
            teachers = [u for u in users if u.role == 'TEACHER']
            admins = [u.id for u in users if u.role == 'ADMIN']
            teacher_ids = [u.id for u in teachers]
            rooms = (await db.scalars(select(Classroom).where(Classroom.teacher_id.in_(teacher_ids)))).all()
            for room in rooms:
                members = (await db.scalars(select(ClassroomStudent.student_id).where(
                    ClassroomStudent.classroom_id == room.id, ClassroomStudent.is_active.is_(True)))).all()
                assignments = (await db.scalars(select(LearningAssignment).where(LearningAssignment.classroom_id == room.id))).all()
                for assignment in assignments:
                    targets = (await db.scalars(select(AssignmentTarget).where(
                        AssignmentTarget.assignment_id == assignment.id, AssignmentTarget.student_id.in_(members)))).all()
                    await assignment_created(db, assignment, [t.student_id for t in targets])
                    for target in targets:
                        if target.status in ('SUBMITTED', 'COMPLETED'):
                            await assignment_submitted(db, assignment.id, target.student_id)
                            if target.score is not None:
                                await notify(db, [target.student_id], event_key=f'existing-result:{target.id}',
                                    kind='ASSIGNMENT_GRADED', title='Bài tập đã có kết quả',
                                    body=f'{assignment.title} · Điểm đã lưu: {target.score:g}',
                                    entity_type='assignment', entity_id=assignment.id, workspace='STUDENT')
                for i, (title, body) in enumerate([
                    ('[Mẫu] Lịch ôn tập Lịch sử', 'Thông báo mẫu để trải nghiệm: lớp chuẩn bị ghi chú và câu hỏi cho buổi ôn tập tiếp theo.'),
                    ('[Mẫu] Hướng dẫn xem thông báo', 'Bấm chuông để xem tin mới; chọn Xem toàn bộ thông báo để lọc đã đọc/chưa đọc và mở nội dung liên quan.'),
                ]):
                    pk = ident(f'notice:{room.id}:{i}')
                    notice = await db.get(SchoolNotice, pk)
                    if notice is None:
                        notice = SchoolNotice(id=pk, classroom_id=room.id, author_id=room.teacher_id, title=title, body=body)
                        db.add(notice)
                        await db.flush()
                    await classroom_notice(db, notice)
                staff = (await db.scalars(select(StaffAssignment).where(StaffAssignment.classroom_id == room.id,
                    StaffAssignment.is_active.is_(True), StaffAssignment.academic_year == room.school_year))).all()
                for item in staff:
                    await staff_assigned(db, item, room)

            topic = await db.scalar(select(HistoricalTopic).order_by(HistoricalTopic.code).limit(1))
            if topic is None:
                raise RuntimeError('No historical topic; rolling back.')
            for teacher in teachers:
                for status in ('PENDING', 'NEEDS_REVISION'):
                    pk = ident(f'doc:{teacher.id}:{status}')
                    doc = await db.get(TeachingDocument, pk)
                    if doc is None:
                        content = 'Tài liệu mẫu để xem chức năng thông báo. Không phải học liệu đã xuất bản.'
                        doc = TeachingDocument(id=pk, owner_id=teacher.id, topic_id=topic.id,
                            title='[Mẫu] Tài liệu ' + ('chờ duyệt' if status == 'PENDING' else 'cần bổ sung nguồn'),
                            grade=12, textbook='Kết nối tri thức', filename='thong-bao-mau.txt',
                            sha256=hashlib.sha256(content.encode()).hexdigest(), file_bytes=content.encode(),
                            text=content, chunks=[{'id':'sample-1', 'text':content}], status=status,
                            review_note='Bổ sung nguồn và quyền sử dụng trước khi xuất bản.' if status == 'NEEDS_REVISION' else None)
                        db.add(doc)
                        await db.flush()
                    if status == 'PENDING':
                        await notify(db, admins, event_key=f'existing-review:{pk}', kind='REVIEW_REQUESTED',
                            title='[Mẫu] Có tài liệu đang chờ duyệt', body=teacher.full_name + ' · ' + doc.title,
                            entity_type='document', entity_id=pk, workspace='ADMIN')
                    else:
                        await notify(db, [teacher.id], event_key=f'existing-revision:{pk}', kind='DOCUMENT_REVIEWED',
                            title='[Mẫu] Tài liệu cần bổ sung nguồn', body=doc.title + ' · ' + doc.review_note,
                            entity_type='document', entity_id=pk, workspace='SUBJECT_TEACHER')
            report = []
            for user in users:
                inbox = (await db.scalars(select(Notification).where(Notification.recipient_id == user.id))).all()
                for row in inbox:
                    await resolve_target(db, user, row)
                report.append({'username':user.username, 'total':len(inbox), 'unread':sum(n.read_at is None for n in inbox)})
        print(json.dumps({'status':'OK','accounts':report}, ensure_ascii=False))
    await engine.dispose()


if __name__ == '__main__':
    asyncio.run(main())
