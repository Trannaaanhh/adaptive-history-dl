"""Explicit delegated scopes. A policy checkbox alone never grants an action.

No account roles, staff assignments, memberships or parent links are synthesized.
Callers must still check resource ownership and business-state transitions.
"""
from datetime import datetime, timezone
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select, text

SELF_FEATURES = frozenset({'scanner', 'student', 'cat', 'family', 'assistant'})
# Scope vocabulary only; runtime delegation is activated separately below.
CLASS_FEATURES = frozenset({'parent_link_review', 'homeroom', 'notices', 'reports',
                            'lesson_plans', 'slides', 'live_classes', 'timetable', 'assignments', 'peer_review', 'shared_drafts'})
# Enable delegation only after the feature's object-level reads and writes are
# integrated. Policy configuration remains available for every matrix cell.
DELEGATED_FEATURES = frozenset({'documents','questions','reports','parent_link_review','notices'})


def scope_types(feature):
    if feature in SELF_FEATURES:
        return ['SELF']
    if feature in CLASS_FEATURES:
        return ['CLASS', 'SYSTEM']
    # Resources without an explicit classroom audience must not be delegated
    # using grade/textbook as a surrogate for a class boundary.
    return ['SYSTEM']


def valid_scopes(scopes, feature, at=None):
    at = at or datetime.now(timezone.utc)
    result = []
    for scope in scopes:
        if scope.get('kind') not in scope_types(feature):
            continue
        expiry = scope.get('expires_at')
        if expiry:
            expiry = datetime.fromisoformat(expiry.replace('Z', '+00:00'))
            if expiry.tzinfo is None or expiry <= at:
                continue
        result.append(scope)
    return result


async def grants_for(db, user_id, workspace=None):
    params = {'user': user_id}
    clause = ''
    if workspace:
        clause = ' AND workspace=:workspace'
        params['workspace'] = workspace
    return (await db.execute(text(
        'SELECT workspace, feature, scopes, revision FROM workspace_feature_grants '
        'WHERE user_id=:user' + clause), params)).mappings().all()


async def delegated_scopes(db, user, workspace, feature):
    """Read committed grants on every request; no cross-account/global cache."""
    from src.services.feature_access import feature_allowed
    if feature not in DELEGATED_FEATURES or not feature_allowed(workspace,feature):return []
    rows = await grants_for(db, user.id, workspace)
    scopes = next((row['scopes'] for row in rows if row['feature'] == feature), [])
    scopes = valid_scopes(scopes, feature)
    if not scopes:
        return []
    # A stale CLASS grant stops applying when the class changes academic year.
    from src.models.user import Classroom
    class_ids = [UUID(s['classroom_id']) for s in scopes if s['kind'] == 'CLASS']
    years = dict((await db.execute(select(Classroom.id, Classroom.school_year).where(
        Classroom.id.in_(class_ids)))).all()) if class_ids else {}
    return [s for s in scopes if s['kind'] != 'CLASS'
            or years.get(UUID(s['classroom_id'])) == s['academic_year']]


async def validate_grant_scopes(db, feature, scopes):
    from src.models.user import Classroom
    seen = set()
    for scope in scopes:
        kind = scope['kind']
        if kind not in scope_types(feature):
            raise HTTPException(422, 'Chức năng này cần phạm vi ' + '/'.join(scope_types(feature)))
        if kind == 'CLASS':
            if not scope.get('classroom_id') or not scope.get('academic_year'):
                raise HTTPException(422, 'Chọn lớp và năm học cho phạm vi lớp')
            room = await db.get(Classroom, UUID(scope['classroom_id']))
            if room is None or room.school_year != scope['academic_year']:
                raise HTTPException(422, 'Lớp hoặc năm học không còn hợp lệ')
        elif scope.get('classroom_id') or scope.get('academic_year'):
            raise HTTPException(422, 'SELF/SYSTEM không nhận lớp hoặc năm học')
        key = (kind, scope.get('classroom_id'), scope.get('academic_year'))
        if key in seen:
            raise HTTPException(422, 'Phạm vi bị trùng')
        seen.add(key)
    if any(s['kind'] == 'SYSTEM' for s in scopes) and len(scopes) != 1:
        raise HTTPException(422, 'SYSTEM phải được xác nhận riêng, không gộp với lớp')


async def parent_review_classes(db, user, workspace):
    """Only explicitly granted classrooms, plus existing native staff scope."""
    from sqlalchemy import union
    from src.models.user import Classroom
    from src.services.workspaces import scoped_classes
    native = (scoped_classes(user.id, workspace) if workspace in
              ('SUBJECT_TEACHER', 'HOMEROOM_TEACHER') else select(Classroom.id).where(False))
    if workspace == 'ADMIN' and user.role == 'ADMIN':
        return select(Classroom.id)
    scopes = await delegated_scopes(db, user, workspace, 'parent_link_review')
    if any(s['kind'] == 'SYSTEM' for s in scopes):
        return select(Classroom.id)
    ids = [UUID(s['classroom_id']) for s in scopes if s['kind'] == 'CLASS']
    return union(native, select(Classroom.id).where(Classroom.id.in_(ids)))


async def report_classes(db, user, workspace=None):
    """Heatmap delegation only; never affects assignment creation guards."""
    from sqlalchemy import union
    from src.models.user import Classroom
    from src.services.workspaces import validate_workspace, scoped_classes
    from src.services.feature_access import config, feature_enabled
    scope = workspace or ('SUBJECT_TEACHER' if user.role == 'TEACHER' else user.role)
    await validate_workspace(db, user, scope)
    if not feature_enabled((await config(db))['rules'], scope, 'reports'):
        raise HTTPException(403, 'Workspace chưa được bật báo cáo lớp')
    if user.role == 'ADMIN' and scope == 'ADMIN':
        return select(Classroom.id)
    native = (scoped_classes(user.id, scope) if scope == 'SUBJECT_TEACHER'
              else select(Classroom.id).where(False))
    scopes = await delegated_scopes(db, user, scope, 'reports')
    if scope != 'SUBJECT_TEACHER' and not scopes:
        raise HTTPException(403, 'Chưa được cấp phạm vi xem báo cáo trong workspace này')
    if any(s['kind'] == 'SYSTEM' for s in scopes):
        return select(Classroom.id)
    ids = [UUID(s['classroom_id']) for s in scopes if s['kind'] == 'CLASS']
    return union(native, select(Classroom.id).where(Classroom.id.in_(ids)))


async def delegated_review_recipients(db, classroom_id):
    """Group recipients by actual workspace; never create a synthetic role."""
    from src.models.user import User, Classroom
    from src.services.workspaces import roles_for
    room = await db.get(Classroom, classroom_id)
    if room is None:
        return {}
    rows = (await db.execute(text('SELECT user_id,workspace,scopes FROM workspace_feature_grants '
                                 "WHERE feature='parent_link_review' AND scopes<>'[]'::jsonb"))).mappings().all()
    from src.services.feature_access import config, feature_enabled
    policy=await config(db)
    recipients = {}
    for row in rows:
        if not feature_enabled(policy['rules'],row['workspace'],'parent_link_review'):continue
        scopes = valid_scopes(row['scopes'], 'parent_link_review')
        if not any(s['kind'] == 'SYSTEM' or (s['kind'] == 'CLASS' and s['classroom_id'] == str(room.id)
                   and s['academic_year'] == room.school_year) for s in scopes):
            continue
        user = await db.get(User, row['user_id'])
        if not user or not user.is_active or not user.is_verified or user.status == 'LOCKED':
            continue
        if row['workspace'] not in {r['code'] for r in await roles_for(db,user)}:
            continue
        recipients.setdefault(row['workspace'], set()).add(user.id)
    return recipients


async def notice_classes(db, user, workspace):
    """Notice-specific delegation; never changes shared role or class guards."""
    from sqlalchemy import union
    from src.models.user import Classroom
    from src.services.workspaces import validate_workspace, scoped_classes
    from src.services.feature_access import config, feature_enabled
    await validate_workspace(db, user, workspace)
    if not feature_enabled((await config(db))['rules'], workspace, 'notices'):
        raise HTTPException(403, 'Workspace hiện tại chưa bật thông báo gia đình')
    scopes = await delegated_scopes(db, user, workspace, 'notices')
    if workspace != 'HOMEROOM_TEACHER' and not scopes:
        raise HTTPException(403, 'Chưa được cấp phạm vi gửi thông báo gia đình trong workspace này')
    native = scoped_classes(user.id, 'HOMEROOM_TEACHER') if workspace == 'HOMEROOM_TEACHER' else select(Classroom.id).where(False)
    if any(scope['kind'] == 'SYSTEM' for scope in scopes):
        return select(Classroom.id)
    ids = [UUID(scope['classroom_id']) for scope in scopes if scope['kind'] == 'CLASS']
    return union(native, select(Classroom.id).where(Classroom.id.in_(ids)))


async def notice_room(db, user, workspace, classroom_id):
    from src.models.user import Classroom
    room = await db.scalar(select(Classroom).where(Classroom.id == classroom_id,
        Classroom.id.in_(await notice_classes(db, user, workspace))))
    if room is None:
        raise HTTPException(404, 'Lớp không thuộc phạm vi thông báo gia đình được cấp')
    return room


# Endpoint opt-in only: shared JWT, require_role and require_permission stay unchanged.
from dataclasses import dataclass

@dataclass(frozen=True)
class FeatureActor:
    user: object
    workspace: str
    feature: str
    scopes: tuple
    native: bool

    def __getattr__(self, name):
        return getattr(self.user, name)


def native_admin(actor):
    if isinstance(actor, FeatureActor):
        return actor.native and actor.workspace == 'ADMIN' and actor.user.role == 'ADMIN'
    return actor.role == 'ADMIN'


async def authorize_feature(db, user, workspace, feature, native_workspaces=None):
    from src.services.workspaces import validate_workspace
    from src.services.feature_access import FEATURES, config, feature_enabled
    if feature not in FEATURES:
        raise HTTPException(403, 'Chức năng không hợp lệ')
    await validate_workspace(db, user, workspace)
    if not feature_enabled((await config(db))['rules'], workspace, feature):
        raise HTTPException(403, 'Workspace hiện tại chưa bật chức năng này')
    native = workspace in (native_workspaces if native_workspaces is not None else FEATURES[feature][1])
    scopes = await delegated_scopes(db, user, workspace, feature) if feature in DELEGATED_FEATURES else []
    if not native and (feature not in DELEGATED_FEATURES or not scopes):
        raise HTTPException(403, 'Chưa được cấp phạm vi sử dụng chức năng trong workspace này')
    return FeatureActor(user, workspace, feature, tuple(scopes), native)


def feature_user(feature, native_workspaces=None):
    from fastapi import Depends, Header
    from src.core.database import get_db
    from src.core.security import get_current_user
    async def actor(user=Depends(get_current_user), db=Depends(get_db), active:str|None=Header(None,alias='X-Active-Role')):
        scope=active or ('SUBJECT_TEACHER' if user.role=='TEACHER' else user.role)
        return await authorize_feature(db,user,scope,feature,native_workspaces)
    return actor


def feature_class_query(actor, native_scope='SUBJECT_TEACHER'):
    """Explicitly called by class-bound features; no global class query is changed."""
    from sqlalchemy import union
    from src.models.user import Classroom, ClassroomStudent
    from src.services.workspaces import scoped_classes
    if not isinstance(actor, FeatureActor):
        return scoped_classes(actor.id,native_scope)
    if actor.feature not in CLASS_FEATURES:
        raise HTTPException(403, 'Chức năng chưa có phạm vi lớp')
    if actor.native and actor.workspace=='ADMIN':
        return select(Classroom.id)
    if actor.native and actor.workspace in ('SUBJECT_TEACHER','HOMEROOM_TEACHER','HEAD_OF_DEPARTMENT'):
        base=scoped_classes(actor.id,actor.workspace)
    elif actor.native and actor.workspace=='STUDENT':
        base=select(ClassroomStudent.classroom_id).where(ClassroomStudent.student_id==actor.id,ClassroomStudent.is_active.is_(True))
    else:
        base=select(Classroom.id).where(False)
    if any(scope['kind']=='SYSTEM' for scope in actor.scopes):
        return select(Classroom.id)
    ids=[UUID(scope['classroom_id']) for scope in actor.scopes if scope['kind']=='CLASS']
    return union(base,select(Classroom.id).where(Classroom.id.in_(ids)))


async def feature_room(db, actor, classroom_id, lock=False):
    from src.models.user import Classroom
    if not isinstance(actor,FeatureActor):
        from src.services.school import owned_class
        return await owned_class(db,actor,classroom_id,lock)
    statement=select(Classroom).where(Classroom.id==classroom_id,Classroom.id.in_(feature_class_query(actor)))
    if lock:statement=statement.with_for_update()
    room=await db.scalar(statement)
    if room is None:raise HTTPException(404,'Lớp không thuộc phạm vi chức năng được cấp')
    return room


async def picker_class_queries(db, user, workspace):
    """Read-only class picker; never authorizes any class operation."""
    from sqlalchemy import union, or_, and_
    from src.models.user import Classroom, ClassroomStudent
    from src.services.workspaces import validate_workspace, scoped_classes
    from src.services.feature_access import config, feature_enabled
    await validate_workspace(db,user,workspace)
    if workspace=='ADMIN' and user.role=='ADMIN':
        native=select(Classroom.id)
    elif workspace in ('SUBJECT_TEACHER','HOMEROOM_TEACHER','HEAD_OF_DEPARTMENT'):
        native=scoped_classes(user.id,workspace)
    elif workspace=='STUDENT':
        native=select(ClassroomStudent.classroom_id).where(ClassroomStudent.student_id==user.id,ClassroomStudent.is_active.is_(True))
    else:
        native=select(Classroom.id).where(False)
    policy=await config(db);conditions=[]
    for row in await grants_for(db,user.id,workspace):
        feature=row['feature']
        if feature not in DELEGATED_FEATURES or (feature not in CLASS_FEATURES and feature!='classrooms') or not feature_enabled(policy['rules'],workspace,feature):continue
        for scope in valid_scopes(row['scopes'],feature):
            if scope['kind']=='SYSTEM':return (select(Classroom.id) if feature=='classrooms' else native),select(Classroom.id)
            if scope['kind']=='CLASS':conditions.append(and_(Classroom.id==UUID(scope['classroom_id']),Classroom.school_year==scope['academic_year']))
    extra=select(Classroom.id).where(or_(*conditions) if conditions else False)
    return native,union(native,extra)
