"""Navigation counters: live business tasks survive marking the inbox as read.

Each task is identified by its business entity, never by delivery/event count.
Information counters use unread inbox entries, restricted to current access.
"""
from collections import defaultdict
from sqlalchemy import select, func, text
from src.models.user import Classroom, ClassroomStudent
from src.models.assignment import LearningAssignment, AssignmentTarget
from src.models.school import StaffAssignment, ClassJoinRequest, TeacherRoleRequest, ParentLink, SchoolNotice, PeerReview
from src.models.workflows import TeachingDocument
from src.models.question import Question
from src.models.notification import Notification
from src.services.workspaces import roles_for
from src.services.school import teaching_class_ids
from src.services.feature_access import config


TAB_FEATURES = {
    'STUDENT': {'dashboard': 'student', 'assignments': 'assignments', 'library': 'student'},
    'SUBJECT_TEACHER': {'classes': 'reports', 'assignments': 'assignments', 'ai-assistant': 'documents', 'shared-drafts': 'shared_drafts'},
    'ADMIN': {'users': 'users', 'staff-duties': 'classrooms', 'role-permissions': None, 'content-review': 'publication', 'operations': 'operations'},
    'HOMEROOM_TEACHER': {'dashboard': 'homeroom'},
    'HEAD_OF_DEPARTMENT': {'dashboard': 'peer_review'},
    'PARENT': {'dashboard': 'family'},
}


async def navigation_badges(db, user):
    roles = {r['code'] for r in await roles_for(db, user)}
    rules = (await config(db))['rules']
    tasks = defaultdict(set)
    information = defaultdict(int)
    # Batch-load current access. There are no queries per inbox item.
    own_rooms = set((await db.scalars(teaching_class_ids(user.id))).all()) if user.role == 'TEACHER' else set()
    member_rooms = set((await db.scalars(select(ClassroomStudent.classroom_id).where(
        ClassroomStudent.student_id == user.id, ClassroomStudent.is_active.is_(True)))).all())
    assignments = (await db.execute(select(LearningAssignment, AssignmentTarget).join(
        AssignmentTarget, AssignmentTarget.assignment_id == LearningAssignment.id).where(
        AssignmentTarget.student_id == user.id, LearningAssignment.classroom_id.in_(member_rooms)))).all()
    student_assignments = {a.id: (a, target) for a, target in assignments}
    teacher_assignments = {a.id: a for a in (await db.scalars(select(LearningAssignment).where(
        LearningAssignment.classroom_id.in_(own_rooms)))).all()}
    docs = {d.id: d for d in (await db.scalars(select(TeachingDocument).where(TeachingDocument.owner_id == user.id))).all()}
    duties = {s.id: s for s in (await db.scalars(select(StaffAssignment).join(Classroom,
        Classroom.id == StaffAssignment.classroom_id).where(StaffAssignment.user_id == user.id,
        StaffAssignment.is_active.is_(True), StaffAssignment.academic_year == Classroom.school_year))).all()}
    requests = {r.id: r for r in (await db.scalars(select(ClassJoinRequest).where(
        (ClassJoinRequest.student_id == user.id) | ClassJoinRequest.classroom_id.in_(own_rooms)))).all()}
    attempts = {r['id']: r for r in (await db.execute(text("""
        SELECT a.id,a.student_id,a.classroom_id,a.status,a.body,d.status AS document_status
        FROM library_attempts a JOIN teaching_documents d ON d.id=a.document_id
        WHERE a.student_id=:user OR a.classroom_id IN (
          SELECT s.classroom_id FROM staff_assignments s JOIN classrooms c ON c.id=s.classroom_id
          WHERE s.user_id=:user AND s.is_active AND s.role_scope='SUBJECT_TEACHER' AND s.academic_year=c.school_year)
    """), {'user': user.id})).mappings()}

    def task(scope, tab, kind, id):
        tasks[scope, tab].add((kind, id))

    if 'STUDENT' in roles:
        for id, (assignment, target) in student_assignments.items():
            if target.status not in ('SUBMITTED', 'COMPLETED', 'CANCELLED', 'REVOKED') and assignment.status == 'PUBLISHED':
                task('STUDENT', 'assignments', 'assignment', id)
    if 'SUBJECT_TEACHER' in roles:
        for request in requests.values():
            if request.classroom_id in own_rooms and request.status == 'PENDING':
                task('SUBJECT_TEACHER', 'classes', 'join_request', request.id)
        for doc in docs.values():
            if doc.status in ('REJECTED', 'NEEDS_REVISION'):
                task('SUBJECT_TEACHER', 'ai-assistant', 'document', doc.id)
        for row in attempts.values():
            if row['classroom_id'] in own_rooms and row['status'] == 'SUBMITTED' and row['body'].get('activity_snapshot', {}).get('kind') == 'essay' and rules.get('SUBJECT_TEACHER', {}).get('reports', True):
                task('SUBJECT_TEACHER', 'ai-assistant', 'library_attempt', row['id'])
        # Superseded reviews must stop counting after the draft is resubmitted.
        seen_drafts = set()
        for review in (await db.scalars(select(PeerReview).where(PeerReview.owner_id == user.id,
            PeerReview.classroom_id.in_(own_rooms)).order_by(PeerReview.created_at.desc(), PeerReview.id.desc()))).all():
            if review.draft_id in seen_drafts:
                continue
            seen_drafts.add(review.draft_id)
            if review.status in ('REJECTED', 'NEEDS_REVISION'):
                task('SUBJECT_TEACHER', 'shared-drafts', 'peer_review', review.draft_id)
    if 'ADMIN' in roles:
        for id in (await db.scalars(select(TeacherRoleRequest.id).where(TeacherRoleRequest.status == 'PENDING'))).all():
            task('ADMIN', 'users', 'teacher_request', id)
        for id in (await db.scalars(select(TeachingDocument.id).where(TeachingDocument.status == 'PENDING'))).all():
            task('ADMIN', 'content-review', 'document', id)
        for id in (await db.scalars(select(Question.id).where(Question.is_active.is_(True),
            Question.review_status.in_(['PENDING', 'TEACHER_APPROVED'])))).all():
            task('ADMIN', 'content-review', 'question', id)
    for scope in ('HOMEROOM_TEACHER', 'HEAD_OF_DEPARTMENT'):
        rooms = {s.classroom_id for s in duties.values() if s.role_scope == scope}
        if scope == 'HOMEROOM_TEACHER':
            ids = (await db.scalars(select(ParentLink.id).where(ParentLink.classroom_id.in_(rooms), ParentLink.status == 'PENDING'))).all()
            kind = 'parent_link'
        else:
            ids = (await db.scalars(select(PeerReview.id).where(PeerReview.classroom_id.in_(rooms),
                PeerReview.owner_id != user.id, PeerReview.status == 'PENDING'))).all()
            kind = 'peer_review'
        for id in ids:
            task(scope, 'dashboard', kind, id)

    notices = set((await db.scalars(select(SchoolNotice.id).where(SchoolNotice.classroom_id.in_(member_rooms),
        (SchoolNotice.student_id.is_(None)) | (SchoolNotice.student_id == user.id)))).all())
    published_docs = set((await db.scalars(select(TeachingDocument.id).join(Classroom,
        (Classroom.grade == TeachingDocument.grade) & (Classroom.textbook == TeachingDocument.textbook)).where(
        Classroom.id.in_(member_rooms), TeachingDocument.status == 'PUBLISHED',
        TeachingDocument.source_url.is_not(None), TeachingDocument.source_url != '',
        TeachingDocument.usage_rights.is_not(None), TeachingDocument.usage_rights != ''))).all())
    parent_links = set((await db.scalars(select(ParentLink.id).join(ClassroomStudent,
        (ClassroomStudent.student_id == ParentLink.student_id) & (ClassroomStudent.classroom_id == ParentLink.classroom_id)).where(
        ParentLink.parent_id == user.id, ParentLink.status == 'APPROVED', ClassroomStudent.is_active.is_(True)))).all())
    unread = (await db.execute(select(Notification.workspace, Notification.kind, Notification.entity_type,
        Notification.entity_id, func.count()).where(Notification.recipient_id == user.id,
        Notification.read_at.is_(None)).group_by(Notification.workspace, Notification.kind,
        Notification.entity_type, Notification.entity_id))).all()
    # Action reminders never become information badges after their task is resolved.
    action_kinds = {'ASSIGNMENT_CREATED', 'ASSIGNMENT_DUE', 'CLASS_JOIN_REQUESTED', 'REVIEW_REQUESTED', 'ADMIN_REQUEST', 'ESSAY_SUBMITTED'}
    for scope, kind, entity, id, count in unread:
        if scope not in roles or kind in action_kinds:
            continue
        tab = None
        if scope == 'STUDENT':
            if entity == 'assignment' and id in student_assignments and kind != 'ASSIGNMENT_OVERDUE': tab = 'assignments'
            elif entity == 'school_notice' and id in notices: tab = 'dashboard'
            elif entity == 'classroom' and id in member_rooms: tab = 'dashboard'
            elif entity == 'join_request' and id in requests and requests[id].student_id == user.id: tab = 'dashboard'
            elif entity == 'student_document' and id in published_docs: tab = 'library'
            elif entity == 'library_attempt' and id in attempts and attempts[id]['student_id'] == user.id and attempts[id]['document_status'] == 'PUBLISHED': tab = 'library'
        elif scope == 'SUBJECT_TEACHER':
            if entity == 'assignment' and id in teacher_assignments: tab = 'assignments'
            elif entity == 'document' and id in docs:
                # A revision notification is represented by the live document task;
                # resubmission clears it even while the old inbox row stays unread.
                if docs[id].status == 'PUBLISHED': tab = 'ai-assistant'
            elif entity == 'staff_assignment' and id in duties: tab = 'classes'
        elif scope == 'ADMIN':
            tab = {'admin_account':'users', 'admin_staff':'staff-duties', 'admin_policy':'role-permissions', 'audit':'operations'}.get(entity)
        elif scope in ('HOMEROOM_TEACHER', 'HEAD_OF_DEPARTMENT') and entity == 'staff_assignment' and id in duties:
            tab = 'dashboard'
        elif scope == 'PARENT' and entity == 'family_link' and id in parent_links:
            tab = 'dashboard'
        if tab and (entity, id) not in tasks[scope, tab]:
            information[scope, tab] += count

    result = {}
    for scope in roles:
        result[scope] = {}
        for tab, feature in TAB_FEATURES.get(scope, {}).items():
            if feature and rules.get(scope, {}).get(feature, True) is False:
                continue
            pending, unread_count = len(tasks[scope, tab]), information[scope, tab]
            result[scope][tab] = {'tasks': pending, 'unread': unread_count, 'total': pending + unread_count}
    return result
