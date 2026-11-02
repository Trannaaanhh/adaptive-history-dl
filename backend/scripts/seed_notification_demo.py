"""Add an isolated, repeatable local demo for the three main notification roles.

Run inside core-service with NOTIFICATION_DEMO_PASSWORD set. Existing accounts,
passwords and read states are preserved. All demo content is labelled [Demo].
"""
import asyncio
from datetime import datetime, timedelta, timezone
import hashlib
import json
import os
from pathlib import Path
import sys
from uuid import NAMESPACE_URL, uuid5

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'services/core-service'))

from sqlalchemy import select
import src.models
from src.core.database import AsyncSessionLocal, engine
from src.core.security import get_password_hash
from src.models.user import User, Classroom, ClassroomStudent
from src.models.school import StaffAssignment, SchoolNotice
from src.models.knowledge import HistoricalTopic
from src.models.question import Question, QuestionOption
from src.models.assignment import LearningAssignment, AssignmentTarget
from src.models.workflows import TeachingDocument, AssignmentQuiz, AssignmentAnswer
from src.models.notification import Notification
from src.services.notifications import notify, resolve_target


def ident(key):
    return uuid5(NAMESPACE_URL, 'adaptive-history:notification-demo:v1:' + key)


async def seed():
    password = os.environ.get('NOTIFICATION_DEMO_PASSWORD')
    if not password:
        raise SystemExit('Set NOTIFICATION_DEMO_PASSWORD for the new local demo accounts.')
    async with AsyncSessionLocal() as db:
        async with db.begin():
            async def add(model, key, **values):
                pk = ident(key)
                row = await db.get(model, pk)
                if row is None:
                    row = model(id=pk, **values)
                    db.add(row)
                    await db.flush()
                return row

            accounts = {}
            for role, username, name in [
                ('STUDENT', 'demo_hocsinh', '[Demo] Học sinh thông báo'),
                ('TEACHER', 'demo_giaovien', '[Demo] Giáo viên thông báo'),
                ('ADMIN', 'demo_admin', '[Demo] Quản trị thông báo'),
            ]:
                existing = await db.scalar(select(User).where(User.username == username))
                if existing and existing.id != ident(username):
                    raise RuntimeError(f'Username {username} belongs to another account; aborting.')
                accounts[role] = await add(User, username, username=username,
                    email=username + '@notification-demo.example.com', full_name=name,
                    password_hash=get_password_hash(password), role=role, is_active=True,
                    is_verified=True, status='ACTIVE', profile_completed=True, permissions={})
            student, teacher, admin = (accounts[r] for r in ('STUDENT', 'TEACHER', 'ADMIN'))
            room = await add(Classroom, 'room', code='DEMO-NOTIFY-12', class_code='TBNOV26',
                name='[Demo] 12 - Trải nghiệm thông báo', grade=12, textbook='Kết nối tri thức',
                school_year='2026-2027', teacher_id=teacher.id)
            await add(ClassroomStudent, 'member', classroom_id=room.id, student_id=student.id, is_active=True)
            staff = await add(StaffAssignment, 'staff', user_id=teacher.id, classroom_id=room.id,
                role_scope='SUBJECT_TEACHER', subject_code='HISTORY', academic_year=room.school_year, is_active=True)
            now = datetime.now(timezone.utc)
            topic = await db.scalar(select(HistoricalTopic).where(HistoricalTopic.title.ilike('%tháng Tám%')).limit(1))
            if topic is None:
                topic = await db.scalar(select(HistoricalTopic).order_by(HistoricalTopic.code).limit(1))
            if topic is None:
                raise RuntimeError('No historical topic available; demo transaction rolled back.')
            question = await add(Question, 'quiz-question', topic_id=topic.id,
                content='[Demo] Cách mạng tháng Tám ở Việt Nam diễn ra vào năm nào?',
                created_by=teacher.id, usage_scope='CLASS_PRIVATE', review_status='APPROVED',
                explanation='Cách mạng tháng Tám diễn ra năm 1945.',
                source_reference='https://vi.wikipedia.org/wiki/C%C3%A1ch_m%E1%BA%A1ng_Th%C3%A1ng_T%C3%A1m')
            for index, year in enumerate([1930, 1945, 1954, 1975]):
                await add(QuestionOption, f'option:{index}', question_id=question.id,
                    option_key='ABCD'[index], content=str(year), is_correct=index == 1, order_index=index)
            sequence = 0

            async def event(user, key, kind, title, body, entity_type, entity_id, workspace, read=False):
                nonlocal sequence
                event_key = 'notification-demo:v1:' + key
                existing = await db.scalar(select(Notification.id).where(
                    Notification.recipient_id == user.id, Notification.event_key == event_key))
                await notify(db, [user.id], event_key=event_key, kind=kind,
                    title='[Demo] ' + title, body=body, entity_type=entity_type,
                    entity_id=entity_id, workspace=workspace)
                if not existing:
                    row = await db.scalar(select(Notification).where(
                        Notification.recipient_id == user.id, Notification.event_key == event_key))
                    row.created_at = now - timedelta(minutes=sequence * 7)
                    row.read_at = now - timedelta(minutes=1) if read else None
                sequence += 1

            await event(student, 'enrolled', 'CLASS_ENROLLED', 'Bạn đã được thêm vào lớp',
                room.name, 'classroom', room.id, 'STUDENT', read=True)
            await event(teacher, 'staff', 'STAFF_ASSIGNED', 'Phân công giảng dạy Lịch sử',
                room.name + ' · 2026-2027', 'staff_assignment', staff.id, 'SUBJECT_TEACHER')
            await event(admin, 'staff-admin', 'STAFF_CHANGED', 'Đã phân công giáo viên cho lớp demo',
                teacher.full_name + ' · ' + room.name, 'admin_staff', staff.id, 'ADMIN')

            for i, (title, body) in enumerate([
                ('Lịch ôn tập Lịch sử tuần này', 'Lớp ôn tập lúc 19:30 thứ Tư. Chuẩn bị ghi chú về Cách mạng tháng Tám.'),
                ('Hướng dẫn dùng chuông thông báo', 'Bấm chuông để xem tin mới; chọn Xem toàn bộ thông báo để lọc đã đọc/chưa đọc.'),
                ('Chuẩn bị buổi thảo luận lịch sử', 'Mỗi bạn chuẩn bị một câu hỏi và một dẫn chứng. Đây là nội dung minh họa chức năng.'),
            ]):
                notice = await add(SchoolNotice, f'notice:{i}', classroom_id=room.id,
                    author_id=teacher.id, title='[Demo] ' + title, body=body)
                await event(student, f'notice:{i}', 'CLASS_NOTICE', title, body,
                    'school_notice', notice.id, 'STUDENT', read=i == 2)

            for i, title in enumerate(['Ôn tập Cách mạng tháng Tám', 'Củng cố kiến thức năm 1945', 'Luyện tập trước buổi thảo luận']):
                assignment = await add(LearningAssignment, f'assignment:{i}', teacher_id=teacher.id,
                    classroom_id=room.id, title='[Demo] ' + title,
                    description='Bài minh họa để thử thông báo, giao bài và xem kết quả.',
                    status='PUBLISHED', target_type='ALL', due_date=now + timedelta(days=3+i))
                submitted = i == 1
                await add(AssignmentTarget, f'target:{i}', assignment_id=assignment.id,
                    student_id=student.id, status='COMPLETED' if submitted else 'PENDING',
                    score=100 if submitted else None, submitted_at=now if submitted else None)
                if not await db.get(AssignmentQuiz, assignment.id):
                    db.add(AssignmentQuiz(assignment_id=assignment.id, duration_minutes=15, questions=[{
                        'id': str(question.id), 'topic_id': str(topic.id), 'content': question.content,
                        'options': ['1930', '1945', '1954', '1975'], 'correct_index': 1,
                        'cognitive_level': 'RECALL', 'source_quote': question.source_reference,
                        'explanation': 'Cách mạng tháng Tám diễn ra năm 1945.',
                    }]))
                    await db.flush()
                if submitted:
                    await add(AssignmentAnswer, 'answer:1', assignment_id=assignment.id,
                        student_id=student.id, answers={str(question.id): 1})
                await event(student, f'assignment:{i}', 'ASSIGNMENT_CREATED', 'Bạn có bài tập mới',
                    assignment.title + ' · hạn nộp sau 3–5 ngày', 'assignment', assignment.id, 'STUDENT')
                if submitted:
                    await event(student, 'graded:1', 'ASSIGNMENT_GRADED', 'Bài tập đã có kết quả',
                        assignment.title + ' · 100%', 'assignment', assignment.id, 'STUDENT')
                    await event(teacher, 'submitted:1', 'ASSIGNMENT_SUBMITTED', 'Học sinh đã nộp bài',
                        student.full_name + ' · ' + assignment.title, 'assignment', assignment.id, 'SUBJECT_TEACHER')

            for i, status in enumerate(['PENDING', 'NEEDS_REVISION']):
                content = 'Tài liệu minh họa chức năng thông báo. Không sử dụng làm học liệu chính thức.\n' + topic.title
                doc = await add(TeachingDocument, f'doc:{i}', owner_id=teacher.id, topic_id=topic.id,
                    title='[Demo] Tài liệu trải nghiệm thông báo ' + str(i+1), grade=12,
                    textbook=room.textbook, filename=f'demo-thong-bao-{i+1}.txt',
                    sha256=hashlib.sha256(content.encode()).hexdigest(), file_bytes=content.encode(),
                    text=content, chunks=[{'id': 'demo-1', 'text': content}], status=status,
                    review_note='Bổ sung nguồn tham khảo trước khi xuất bản.' if i else None)
                if i == 0:
                    await event(admin, 'review', 'REVIEW_REQUESTED', 'Có tài liệu đang chờ duyệt',
                        doc.title, 'document', doc.id, 'ADMIN')
                else:
                    await event(teacher, 'reviewed', 'DOCUMENT_REVIEWED', 'Tài liệu cần bổ sung thông tin',
                        doc.title + ' · Bổ sung nguồn tham khảo trước khi xuất bản.',
                        'document', doc.id, 'SUBJECT_TEACHER', read=True)
            await event(admin, 'account', 'ACCOUNT_CHANGED', 'Đã chuẩn bị tài khoản demo',
                'Ba tài khoản mẫu đã được xác thực để trải nghiệm thông báo.',
                'admin_account', student.id, 'ADMIN', read=True)

            # Ensure every demo notification has a real, currently accessible destination.
            report = []
            for user in accounts.values():
                rows = (await db.scalars(select(Notification).where(Notification.recipient_id == user.id,
                    Notification.event_key.like('notification-demo:v1:%')))).all()
                for row in rows:
                    await resolve_target(db, user, row)
                report.append({'username': user.username, 'role': user.role, 'total': len(rows),
                    'unread': sum(row.read_at is None for row in rows)})
        print(json.dumps({'status': 'OK', 'accounts': report}, ensure_ascii=False))
    await engine.dispose()


if __name__ == '__main__':
    asyncio.run(seed())
