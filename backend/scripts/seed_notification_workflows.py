"""Small actionable local workflows for hocsinh1 / giaovien1 / admin.

Creates real quiz content and source documents. Reviews, assignment creation,
publication requests and joining run through the normal HTTP API. Rerunning
preserves decisions, submissions, passwords and read states.
"""
import asyncio
import hashlib
import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from uuid import uuid5, NAMESPACE_URL

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'services/core-service'))
import httpx
from sqlalchemy import select
import src.models
from src.core.database import AsyncSessionLocal, engine
from src.core.security import create_access_token
from src.models.user import User, Classroom, ClassroomStudent
from src.models.knowledge import HistoricalTopic
from src.models.question import Question, QuestionOption
from src.models.assignment import LearningAssignment
from src.models.school import ClassJoinRequest
from src.models.workflows import TeachingDocument
from src.services.document_studio import extract_document

SOURCE = 'https://baotanghochiminh.vn/chu-tich-ho-chi-minh-doc-ban-tuyen-ngon-doc-lap-khai-sinh-nuoc-viet-nam-dan-chu-cong-hoa.htm'
TITLE = 'Luyện tập 03/11 - Tuyên ngôn Độc lập 1945'
PREFIX = 'workflow-notifications-20261103'
CONTENT = '''TUYÊN NGÔN ĐỘC LẬP NĂM 1945 - PHIẾU ÔN TẬP

Ngày 2/9/1945, Hồ Chí Minh đọc Tuyên ngôn Độc lập tại Ba Đình, Hà Nội.
Sự kiện tuyên bố sự ra đời của nước Việt Nam Dân chủ Cộng hòa.

Mục tiêu: ghi nhớ thời gian, địa điểm và người đọc Tuyên ngôn Độc lập.
Bài tập: lập bảng gồm ba cột thời gian, địa điểm và nhân vật; sau đó giải thích
ngắn gọn ý nghĩa của sự kiện bằng lời của em.

Đây là phiếu luyện tập tự biên soạn, không sao chép toàn văn tài liệu nguồn.
Tài liệu tham khảo: Bảo tàng Hồ Chí Minh, bài giới thiệu sự kiện đọc Tuyên ngôn Độc lập.
'''


def ident(key):
    return uuid5(NAMESPACE_URL, PREFIX + ':' + key)


async def main():
    fresh_questions, fresh_docs = [], []
    async with AsyncSessionLocal() as db:
        async with db.begin():
            users = {u.username:u for u in (await db.scalars(select(User).where(
                User.username.in_(['hocsinh1','giaovien1','admin','hocsinh6'])))).all()}
            if set(users) != {'hocsinh1','giaovien1','admin','hocsinh6'}:
                raise RuntimeError('Required existing accounts are missing.')
            room = await db.scalar(select(Classroom).where(Classroom.class_code == '12A1'))
            topic = await db.scalar(select(HistoricalTopic).where(HistoricalTopic.code == 'TOPIC_DECLARATION_1945'))
            if room is None or topic is None:
                raise RuntimeError('12A1 or the Declaration topic is missing.')
            for i, (question, options, answer, explanation) in enumerate([
                ('Hồ Chí Minh đọc Tuyên ngôn Độc lập vào ngày nào?',
                 ['02/09/1945','19/08/1945','07/05/1954','30/04/1975'],0,'Sự kiện đọc Tuyên ngôn Độc lập diễn ra ngày 2/9/1945.'),
                ('Tuyên ngôn Độc lập năm 1945 được đọc tại địa điểm nào?',
                 ['Huế','Ba Đình, Hà Nội','Sài Gòn','Điện Biên Phủ'],1,'Địa điểm diễn ra sự kiện là Ba Đình, Hà Nội.'),
                ('Ai là người đọc Tuyên ngôn Độc lập năm 1945?',
                 ['Võ Nguyên Giáp','Phạm Văn Đồng','Hồ Chí Minh','Trường Chinh'],2,'Hồ Chí Minh là người đọc Tuyên ngôn Độc lập.'),
            ]):
                qid = ident(f'question:{i}')
                if await db.get(Question, qid) is None:
                    db.add(Question(id=qid, topic_id=topic.id, created_by=users['giaovien1'].id,
                        content=question, explanation=explanation, source_reference=SOURCE,
                        usage_scope='CLASS_PRIVATE', review_status='PENDING', is_active=True,
                        difficulty_level='EASY'))
                    await db.flush()
                    for j, option in enumerate(options):
                        db.add(QuestionOption(id=ident(f'option:{i}:{j}'), question_id=qid,
                            content=option, option_key='ABCD'[j], order_index=j, is_correct=j == answer))
                    fresh_questions.append(qid)
            for key, title in [('review','Phiếu ôn tập 03/11 - Tuyên ngôn Độc lập'),
                               ('revision','Phiếu thảo luận 03/11 - Ý nghĩa ngày Độc lập')]:
                did = ident('document:' + key)
                if await db.get(TeachingDocument, did) is None:
                    raw = (CONTENT + '\nNguồn: ' + SOURCE).encode('utf-8')
                    body, chunks = extract_document('phieu-on-tap-1945.txt', raw)
                    db.add(TeachingDocument(id=did, owner_id=users['giaovien1'].id, topic_id=topic.id,
                        title=title, grade=12, textbook=room.textbook or 'KNTT',
                        filename='phieu-on-tap-1945.txt', file_bytes=raw,
                        sha256=hashlib.sha256(raw).hexdigest(), text=body, chunks=chunks,
                        status='PRIVATE', source_url=SOURCE,
                        usage_rights='Phiếu và câu hỏi tự biên soạn cho lớp học; dẫn nguồn sự kiện từ Bảo tàng Hồ Chí Minh.'))
                    fresh_docs.append((key, did))
            tokens = {name:create_access_token(str(u.id), token_version=u.token_version) for name,u in users.items()}
            classroom_id, student_id = str(room.id), str(users['hocsinh1'].id)

    async with httpx.AsyncClient(base_url='http://localhost:8000/api/v1', timeout=30) as client:
        async def call(name, method, path, payload):
            response = await client.request(method, path, json=payload,
                headers={'Authorization':'Bearer ' + tokens[name]})
            if response.status_code != 200:
                raise RuntimeError(f'{method} {path}: {response.status_code} {response.text[:300]}')
            return response.json()
        for qid in fresh_questions:
            await call('admin','POST',f'/admin/questions/{qid}/review',
                {'approved':True,'review_note':'Đối chiếu ngày, địa điểm, nhân vật với nguồn Bảo tàng Hồ Chí Minh; dùng riêng trong lớp.'})
        for key, did in fresh_docs:
            await call('giaovien1','POST',f'/teacher/documents/{did}/request-publication',{})
            if key == 'revision':
                await call('admin','POST',f'/admin/documents/{did}/review',{'status':'REJECTED',
                    'review_note':'Bổ sung hướng dẫn học sinh phân biệt thời gian, địa điểm và ý nghĩa; sau khi chỉnh sửa hãy gửi duyệt lại.'})
        async with AsyncSessionLocal() as db:
            assignment = await db.scalar(select(LearningAssignment).where(
                LearningAssignment.teacher_id == users['giaovien1'].id, LearningAssignment.title == TITLE))
            if assignment is None:
                created = await call('giaovien1','POST','/teacher/quiz-assignments',{
                    'classroom_id':classroom_id,'title':TITLE,
                    'question_ids':[str(ident(f'question:{i}')) for i in range(3)],
                    'student_ids':[student_id], 'duration_minutes':None,
                    'due_at':(datetime.now(timezone.utc)+timedelta(days=7)).isoformat()})
                assignment_id = created['assignment_id']
            else:
                assignment_id = str(assignment.id)
            request = await db.scalar(select(ClassJoinRequest).where(
                ClassJoinRequest.student_id == users['hocsinh6'].id, ClassJoinRequest.classroom_id == room.id))
            member = await db.scalar(select(ClassroomStudent.id).where(
                ClassroomStudent.student_id == users['hocsinh6'].id, ClassroomStudent.classroom_id == room.id,
                ClassroomStudent.is_active.is_(True)))
            if request is None and member is None:
                await call('hocsinh6','POST','/student/class-join-requests',{'code':'12A1'})
        print(json.dumps({'status':'OK','assignment_id':assignment_id,'assignment_title':TITLE,
            'pending_document':str(ident('document:review')),'revision_document':str(ident('document:revision')),
            'student':'hocsinh1','teacher':'giaovien1','admin':'admin','join_request_student':'hocsinh6'}, ensure_ascii=False))
    await engine.dispose()


if __name__ == '__main__':
    asyncio.run(main())
