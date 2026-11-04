"""Bounded TEST12V1 repair shared by the sync seed and async CLI. No password writes."""
from uuid import uuid4,uuid5,NAMESPACE_URL
from sqlalchemy import select,text
from sqlalchemy.dialects.postgresql import insert
from src.models.user import User,Classroom,ClassroomStudent
from src.models.assignment import LearningAssignment,AssignmentTarget
from src.models.school import StaffAssignment,SchoolNotice,PeerReview,ParentLink
from src.models.workflows import TeachingDocument
from src.models.question import Question
from src.models.notification import Notification,NotificationDelivery
from src.services.notifications import DELIVER_SQL

KEY='history-test-class12-v1'
def uid(key):return uuid5(NAMESPACE_URL,KEY+':'+key)

def backfill_test12(db,apply=False):
    room=db.get(Classroom,uid('class'))
    if not room or room.class_code!='TEST12V1' or room.code!='TEST12_V1':raise ValueError('Expected the original TEST12V1 fixture; no changes made')
    expected={uid('user-'+key) for key in [*(f'hs{i:02d}' for i in range(1,13)),'gv','tt','ph','admin']}
    users={u.id:u for u in db.scalars(select(User).where(User.id.in_(expected),User.is_active.is_(True),User.is_verified.is_(True),User.status!='LOCKED'))}
    for id,u in users.items():
        if not u.username.startswith('test12_'):raise ValueError('Fixture identity mismatch')
    members=set(db.scalars(select(ClassroomStudent.student_id).where(ClassroomStudent.classroom_id==room.id,ClassroomStudent.is_active.is_(True))))&users.keys()
    staff=list(db.scalars(select(StaffAssignment).where(StaffAssignment.classroom_id==room.id,StaffAssignment.academic_year==room.school_year,StaffAssignment.is_active.is_(True))))
    admins=[id for id,u in users.items() if u.role=='ADMIN'];events=[]
    def event(recipients,workspace,entity,id,key,kind,title,body):
        for recipient in set(recipients)&users.keys():events.append(dict(id=uuid4(),recipient_id=recipient,event_key=key,workspace=workspace,entity_type=entity,entity_id=id,kind=kind,title=title,body=body))
    def family(students,key,title,body):
        for link in db.scalars(select(ParentLink).where(ParentLink.id==uid('parent-1'),ParentLink.classroom_id==room.id,ParentLink.student_id.in_(students),ParentLink.status=='APPROVED')):
            event([link.parent_id],'PARENT','family_link',link.id,f'family:{key}:{link.student_id}','FAMILY_UPDATE',title,users[link.student_id].full_name+' · '+body)
    for a in db.scalars(select(LearningAssignment).where(LearningAssignment.classroom_id==room.id,LearningAssignment.status=='PUBLISHED')):
        recipients=set(db.scalars(select(AssignmentTarget.student_id).where(AssignmentTarget.assignment_id==a.id,AssignmentTarget.status.notin_(['COMPLETED','SUBMITTED','GRADED','CANCELLED','REVOKED']))))&members
        event(recipients,'STUDENT','assignment',a.id,f'assignment:{a.id}','ASSIGNMENT_CREATED','Bạn có bài tập mới',a.title)
        family(recipients,f'assignment:{a.id}','Con có bài tập mới',a.title)
    for s in staff:
        event([s.user_id],s.role_scope,'staff_assignment',s.id,f'staff:{s.id}','STAFF_ASSIGNED','Bạn được phân công lớp học',room.name+' · '+room.school_year)
    for n in db.scalars(select(SchoolNotice).where(SchoolNotice.classroom_id==room.id)):
        targets=members if not n.student_id else members&{n.student_id}
        event(targets,'STUDENT','school_notice',n.id,f'notice:{n.id}','CLASS_NOTICE',n.title,n.body)
        family(targets,f'notice:{n.id}',n.title,n.body)
    owners={s.user_id for s in staff if s.user_id in users}
    for d in db.scalars(select(TeachingDocument).where(TeachingDocument.owner_id.in_(owners),TeachingDocument.title.like('[TEST]%'),TeachingDocument.status=='PENDING')):
        event(admins,'ADMIN','document',d.id,f'test12-document-submitted:{d.id}','REVIEW_REQUESTED','Tài liệu TEST đang chờ duyệt',d.title)
    for q in db.scalars(select(Question).where(Question.created_by.in_(owners),Question.content.like('[TEST%'),Question.is_active.is_(True),Question.review_status.in_(['PENDING','TEACHER_APPROVED']))):
        event(admins,'ADMIN','question',q.id,f'question-submitted:{q.id}','REVIEW_REQUESTED','Câu hỏi TEST đang chờ duyệt',q.content[:200])
    heads={s.user_id for s in staff if s.role_scope=='HEAD_OF_DEPARTMENT'}
    for r in db.scalars(select(PeerReview).where(PeerReview.classroom_id==room.id,PeerReview.status=='PENDING')):
        event(heads-{r.owner_id},'HEAD_OF_DEPARTMENT','peer_review',r.id,f'shared-review:{r.id}','REVIEW_REQUESTED','Đề dùng chung đang chờ thẩm định',room.name)
    homeroom={s.user_id for s in staff if s.role_scope=='HOMEROOM_TEACHER'}
    for link in db.scalars(select(ParentLink).where(ParentLink.classroom_id==room.id,ParentLink.status=='PENDING')):
        event(homeroom,'HOMEROOM_TEACHER','parent_link',link.id,f'parent-link-request:{link.id}','REVIEW_REQUESTED','Liên kết phụ huynh đang chờ xác minh',room.name)
    # Match by business object too: runtime resubmissions can use a fresh event key.
    existing=set()
    for model in (Notification,NotificationDelivery):
        existing.update(db.execute(select(model.recipient_id,model.workspace,model.entity_type,model.entity_id,model.kind).where(model.recipient_id.in_(users))).all())
    fresh=[]
    for row in events:
        identity=tuple(row[k] for k in ('recipient_id','workspace','entity_type','entity_id','kind'))
        if identity not in existing:fresh.append(row);existing.add(identity)
    if apply:
        if fresh:db.execute(insert(NotificationDelivery).values(fresh).on_conflict_do_nothing(constraint='uq_notification_delivery_event'))
        # Drain only this fixture's intents, never the global outbox.
        scoped=DELIVER_SQL.replace('WHERE delivered_at IS NULL','WHERE delivered_at IS NULL AND recipient_id = ANY(CAST(:recipients AS uuid[]))')
        db.execute(text(scoped),{'event_key':None,'recipients':list(users)})
    return dict(status='APPLIED' if apply else 'VALID',class_code=room.class_code,eligible_events=len(events),missing_notifications=len(fresh),recipients=len({e['recipient_id'] for e in events}))
