from src.services.workspace_grants import feature_room
"""Shared assignment creation and server clock; used by forms and assistant."""
from uuid import UUID, uuid5, NAMESPACE_URL
from datetime import datetime,timezone,timedelta
from fastapi import HTTPException
from sqlalchemy import select,func,text
from sqlalchemy.orm import selectinload
from src.models.entities import Question,QuestionOption,LearningAssignment,AssignmentTarget,ClassroomStudent
from src.models.workflows import AssignmentQuiz,AssignmentAnswer,QuestionProvenance
from src.services.publication import available_question
from src.services.school import owned_class
def valid_question_options():
    valid_options = select(QuestionOption.question_id).where(
        QuestionOption.question_id == Question.id
    ).group_by(QuestionOption.question_id).having(
        func.count() == 4, func.count().filter(QuestionOption.is_correct.is_(True)) == 1
    ).correlate(Question).exists()
    return valid_options

def assignable_question(owner_id):
    return available_question(owner_id) & valid_question_options()


async def snapshot_questions(db,ids,owner_id=None):
    rows=(await db.execute(select(Question).options(selectinload(Question.options)).where(Question.id.in_(ids),assignable_question(owner_id)).with_for_update(read=True,of=Question))).scalars().all()
    missing = set(ids) - {q.id for q in rows}
    if missing:
        codes = ', '.join('Q-' + str(qid)[:6].upper() for qid in sorted(missing))
        raise HTTPException(422, f'Câu cần thay trước khi giao bài: {codes}')
    by_id={q.id:q for q in rows};result=[]
    provenance_by_id={p.question_id:p for p in (await db.scalars(
        select(QuestionProvenance).where(QuestionProvenance.question_id.in_(ids))
    )).all()}
    for id in ids:
        q=by_id[id];opts=sorted(q.options,key=lambda o:o.order_index)
        if len(opts)!=4 or sum(o.is_correct for o in opts)!=1:raise HTTPException(422,'Câu hỏi cần đúng bốn lựa chọn và một đáp án')
        provenance=provenance_by_id.get(q.id)
        result.append({'id':str(q.id),'topic_id':str(q.topic_id),'content':q.content,'options':[o.content for o in opts],
                       'correct_index':next(i for i,o in enumerate(opts) if o.is_correct),'explanation':q.explanation or '',
                       'cognitive_level':provenance.cognitive_level if provenance else {'EASY':'RECALL','MEDIUM':'UNDERSTAND','HARD':'APPLY'}.get(q.difficulty_level,'UNDERSTAND'),
                       'source_quote':provenance.source_quote if provenance else q.source_reference or ''})
    return result


async def create_assignment(db,user,payload,commit=True):
    request_id=getattr(payload,'request_id',None)
    assignment_id=uuid5(NAMESPACE_URL,f'quiz-assignment:{user.id}:{request_id}') if request_id else None
    await feature_room(db,user,payload.classroom_id,lock=True)
    if assignment_id:
        # PostgreSQL transaction lock serializes retries, including different class payloads.
        await db.execute(text('SELECT pg_advisory_xact_lock(:key)'),{'key':assignment_id.int % (2**63)})
    if assignment_id:
        existing=await db.get(LearningAssignment,assignment_id)
        if existing:
            quiz=await db.get(AssignmentQuiz,assignment_id)
            targets=set((await db.scalars(select(AssignmentTarget.student_id).where(AssignmentTarget.assignment_id==assignment_id))).all())
            same=(existing.teacher_id==user.id and existing.classroom_id==payload.classroom_id
                  and existing.title==payload.title and existing.due_date==payload.due_at and quiz
                  and [q['id'] for q in quiz.questions]==[str(qid) for qid in payload.question_ids]
                  and quiz.duration_minutes==payload.duration_minutes
                  and existing.target_type==('SELECTED' if payload.student_ids else 'ALL')
                  and (payload.student_ids is None or targets==set(payload.student_ids)))
            if not same:raise HTTPException(409,'Mã yêu cầu đã được dùng cho bài khác. Hãy kiểm tra lại trước khi giao.')
            return {'assignment_id':str(existing.id),'classroom_id':str(existing.classroom_id),'students':len(targets),'questions':len(quiz.questions),
                    'duration_minutes':quiz.duration_minutes,'due_at':existing.due_date.isoformat() if existing.due_date else None,'reused':True}
    members=set((await db.execute(select(ClassroomStudent.student_id).where(ClassroomStudent.classroom_id==payload.classroom_id,ClassroomStudent.is_active.is_(True)))).scalars())
    targets=set(payload.student_ids) if payload.student_ids is not None else members
    if not targets or not targets.issubset(members):raise HTTPException(422,'Chọn học sinh đang học trong lớp')
    if len(set(payload.question_ids))!=len(payload.question_ids):raise HTTPException(422,'Câu hỏi không được trùng')
    questions=await snapshot_questions(db,payload.question_ids,user.id)
    due=payload.due_at
    if due is not None and (due.tzinfo is None or due<=datetime.now(timezone.utc)):raise HTTPException(422,'Hạn nộp phải có múi giờ và ở tương lai')
    a=LearningAssignment(teacher_id=user.id,classroom_id=payload.classroom_id,title=payload.title,target_type='SELECTED' if payload.student_ids else 'ALL',due_date=due)
    if assignment_id:a.id=assignment_id
    db.add(a);await db.flush();db.add(AssignmentQuiz(assignment_id=a.id,questions=questions,duration_minutes=payload.duration_minutes))
    for sid in targets:db.add(AssignmentTarget(assignment_id=a.id,student_id=sid))
    from src.services.notifications import assignment_created
    await assignment_created(db,a,targets)
    result={'assignment_id':str(a.id),'classroom_id':str(a.classroom_id),'students':len(targets),'questions':len(questions),'duration_minutes':payload.duration_minutes,'due_at':due.isoformat() if due else None}
    if commit:await db.commit()
    return result

def validate_answers(questions,answers,complete=False):
    ids={q['id'] for q in questions}
    if not set(answers).issubset(ids) or (complete and set(answers)!=ids) or any(type(v) is not int or v not in range(4) for v in answers.values()):
        raise HTTPException(422,'Đáp án không đúng phạm vi đề')

async def finish_attempt(db,target,quiz,answers):
    validate_answers(quiz.questions,answers)
    prior=await db.scalar(select(AssignmentAnswer).where(AssignmentAnswer.assignment_id==target.assignment_id,AssignmentAnswer.student_id==target.student_id))
    if prior:return
    target.saved_answers=dict(answers);target.score=100*sum(answers.get(q['id'])==q['correct_index'] for q in quiz.questions)/len(quiz.questions)
    target.status='COMPLETED';target.submitted_at=datetime.now(timezone.utc)
    db.add(AssignmentAnswer(assignment_id=target.assignment_id,student_id=target.student_id,answers=dict(answers)))
    from src.services.notifications import assignment_submitted
    await assignment_submitted(db,target.assignment_id,target.student_id)
    from src.services.notification_events import assignment_result
    assignment=await db.get(LearningAssignment,target.assignment_id)
    await assignment_result(db,assignment,target.student_id,target.score)

async def expire_attempt(db,target,quiz):
    assignment=await db.get(LearningAssignment,target.assignment_id)
    cutoff=target.deadline_at or assignment.due_date
    if target.status!='COMPLETED' and cutoff and datetime.now(timezone.utc)>=cutoff:
        await finish_attempt(db,target,quiz,target.saved_answers or {})
        return True
    return False

async def start_attempt(db,target,quiz):
    if target.status=='COMPLETED':return
    a=await db.get(LearningAssignment,target.assignment_id)
    first_start=not target.started_at
    if first_start:
        target.started_at=datetime.now(timezone.utc)
        limits=[x for x in (a.due_date,target.started_at+timedelta(minutes=quiz.duration_minutes) if quiz.duration_minutes else None) if x]
        target.deadline_at=min(limits) if limits else None
    await expire_attempt(db,target,quiz)
    if first_start and target.status!='COMPLETED':
        from src.services.notifications import notify,class_teachers
        await notify(db,await class_teachers(db,a.classroom_id),event_key=f'started:{target.assignment_id}:{target.student_id}',
            kind='ASSIGNMENT_STARTED',title='Học sinh đã bắt đầu bài tập',body=a.title,
            entity_type='assignment',entity_id=a.id,workspace='SUBJECT_TEACHER')
