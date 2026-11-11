"""Request-scoped SQL inbox projection. No inbox history is materialized in Python."""
import hashlib
import json
from sqlalchemy import text

TAB_FEATURES = {
 'STUDENT':{'dashboard':'student','assignments':'assignments','library':'student'},
 'SUBJECT_TEACHER':{'classes':'reports','assignments':'assignments','ai-assistant':'documents','shared-drafts':'shared_drafts','parent-link-reviews':'parent_link_review'},
 'ADMIN':{'users':'users','staff-duties':'classrooms','role-permissions':None,'content-review':'publication','operations':'operations'},
 'HOMEROOM_TEACHER':{'dashboard':'homeroom','parent-link-reviews':'parent_link_review'},'HEAD_OF_DEPARTMENT':{'dashboard':'peer_review'},'PARENT':{'dashboard':'family','parent-notices':'family'}}
for _workspace in TAB_FEATURES:
    TAB_FEATURES[_workspace].setdefault('parent-link-reviews','parent_link_review')

async def projection(db,user,scope=None):
    # Policy and effective duties are resolved in the same SQL snapshot as counts.
    roles={'SUBJECT_TEACHER','HOMEROOM_TEACHER','HEAD_OF_DEPARTMENT','PARENT'} if user.role=='TEACHER' else {user.role}
    if user.role=='ADMIN':roles.add('PARENT')
    if scope is not None:roles={scope}
    tabs=[(scope,tab,feature) for scope in sorted(roles) for tab,feature in TAB_FEATURES.get(scope,{}).items()]
    # All SQL fragments are code constants. User identity and policy are bound values.
    tasks=["SELECT NULL::text scope,NULL::text tab,NULL::text entity,NULL::uuid entity_id WHERE false"]
    def add(scope,tab,entity,query):
        tasks.append(f"SELECT '{scope}','{tab}','{entity}',q.id FROM ({query}) q WHERE EXISTS(SELECT 1 FROM tabs WHERE scope='{scope}' AND tab='{tab}')")
    if 'STUDENT' in roles:
        add('STUDENT','assignments','assignment',"SELECT a.id FROM learning_assignments a JOIN assignment_targets t ON t.assignment_id=a.id JOIN member_rooms m ON m.id=a.classroom_id WHERE t.student_id=:user AND a.status='PUBLISHED' AND t.status NOT IN ('SUBMITTED','COMPLETED','GRADED','CANCELLED','REVOKED')")
    if 'SUBJECT_TEACHER' in roles:
        add('SUBJECT_TEACHER','classes','join_request',"SELECT id FROM class_join_requests WHERE classroom_id IN (SELECT id FROM own_rooms) AND status='PENDING'")
        add('SUBJECT_TEACHER','ai-assistant','document',"SELECT id FROM teaching_documents WHERE owner_id=:user AND status IN ('REJECTED','NEEDS_REVISION')")
        add('SUBJECT_TEACHER','ai-assistant','library_attempt',"SELECT id FROM library_attempts WHERE classroom_id IN (SELECT id FROM own_rooms) AND status='SUBMITTED' AND body->'activity_snapshot'->>'kind'='essay' AND COALESCE((SELECT (rules->'SUBJECT_TEACHER'->>'reports')::boolean FROM policy),true)")
        add('SUBJECT_TEACHER','shared-drafts','peer_review',"SELECT draft_id id FROM (SELECT draft_id,status,row_number() OVER(PARTITION BY draft_id ORDER BY created_at DESC,id DESC) rn FROM question_peer_reviews WHERE owner_id=:user AND classroom_id IN (SELECT id FROM own_rooms)) latest WHERE rn=1 AND status IN ('REJECTED','NEEDS_REVISION')")
    for review_scope in sorted(roles.intersection(TAB_FEATURES)):
        add(review_scope,'parent-link-reviews','parent_link',"SELECT id FROM parent_student_links p WHERE p.status='PENDING' AND p.classroom_id IN (SELECT classroom_id FROM review_rooms WHERE scope='"+review_scope+"') AND EXISTS(SELECT 1 FROM classroom_students m WHERE m.classroom_id=p.classroom_id AND m.student_id=p.student_id AND m.is_active)")
    if 'ADMIN' in roles:
        add('ADMIN','users','teacher_request',"SELECT id FROM teacher_role_requests WHERE status='PENDING'")
        add('ADMIN','content-review','document',"SELECT id FROM teaching_documents WHERE status='PENDING'")
        add('ADMIN','content-review','question',"SELECT id FROM questions WHERE is_active AND review_status IN ('PENDING','TEACHER_APPROVED')")
    if 'HEAD_OF_DEPARTMENT' in roles:
        add('HEAD_OF_DEPARTMENT','dashboard','peer_review',"SELECT id FROM question_peer_reviews WHERE status='PENDING' AND owner_id<>:user AND classroom_id IN (SELECT classroom_id FROM duties WHERE role_scope='HEAD_OF_DEPARTMENT')")
    params={'user':user.id,'teacher':user.role=='TEACHER','student':'STUDENT' in roles,'tabs':json.dumps(tabs),'base':'SUBJECT_TEACHER' if user.role=='TEACHER' else user.role,'adult':user.role in ('TEACHER','ADMIN'),'active_scope':scope}
    sql="""WITH
    policy AS (SELECT rules FROM role_feature_policy WHERE id=1),
    member_rooms AS (SELECT classroom_id id FROM classroom_students WHERE :student AND student_id=:user AND is_active),
    duties AS (SELECT s.* FROM staff_assignments s JOIN classrooms c ON c.id=s.classroom_id WHERE :teacher AND s.user_id=:user AND s.is_active AND s.academic_year=c.school_year),
    all_roles AS (SELECT CAST(:base AS text) scope UNION SELECT role_scope FROM duties UNION SELECT 'PARENT' WHERE :adult),
    roles AS (SELECT scope FROM all_roles WHERE CAST(:active_scope AS text) IS NULL OR scope=:active_scope),
    tabs AS (SELECT value->>0 scope,value->>1 tab FROM jsonb_array_elements(CAST(:tabs AS jsonb)) CROSS JOIN policy WHERE value->>0 IN (SELECT scope FROM roles) AND COALESCE((rules->(value->>0)->>(value->>2))::boolean,CASE WHEN value->>2='parent_link_review' THEN CASE WHEN value->>0='HOMEROOM_TEACHER' THEN COALESCE((rules->'HOMEROOM_TEACHER'->>'homeroom')::boolean,true) WHEN value->>0='ADMIN' THEN true ELSE false END ELSE true END)),
    own_rooms AS (SELECT classroom_id id FROM duties WHERE role_scope='SUBJECT_TEACHER'),
    review_rooms AS (
      SELECT role_scope scope,classroom_id FROM duties WHERE role_scope IN ('SUBJECT_TEACHER','HOMEROOM_TEACHER')
      UNION SELECT r.scope,c.id FROM roles r CROSS JOIN classrooms c WHERE r.scope='ADMIN' AND :base='ADMIN'
      UNION SELECT g.workspace,c.id FROM workspace_feature_grants g JOIN roles r ON r.scope=g.workspace
        CROSS JOIN LATERAL jsonb_array_elements(g.scopes) s CROSS JOIN classrooms c
        WHERE g.user_id=:user AND g.feature='parent_link_review'
          AND (NULLIF(s->>'expires_at','') IS NULL OR (s->>'expires_at')::timestamptz>now())
          AND (s->>'kind'='SYSTEM' OR (s->>'kind'='CLASS' AND s->>'classroom_id'=c.id::text AND s->>'academic_year'=c.school_year))
    ),
    tasks AS MATERIALIZED (SELECT DISTINCT * FROM (TASK_SQL) q),
    labeled AS (SELECT n.*,
      CASE
       WHEN workspace='STUDENT' AND entity_type='assignment' AND kind IN ('ASSIGNMENT_CREATED','ASSIGNMENT_DUE','ASSIGNMENT_OVERDUE') THEN 'assignments'
       WHEN workspace='SUBJECT_TEACHER' AND entity_type='join_request' AND kind='CLASS_JOIN_REQUESTED' THEN 'classes'
       WHEN workspace='SUBJECT_TEACHER' AND entity_type='library_attempt' AND kind='ESSAY_SUBMITTED' THEN 'ai-assistant'
       WHEN workspace='SUBJECT_TEACHER' AND entity_type='document' AND kind='DOCUMENT_REVIEWED' AND COALESCE((SELECT decision FROM content_reviews r WHERE n.event_key='document-reviewed:'||r.id::text),'')<>'PUBLISHED' THEN 'ai-assistant'
       WHEN workspace='SUBJECT_TEACHER' AND entity_type='shared_draft' AND EXISTS(SELECT 1 FROM tasks t WHERE t.scope='SUBJECT_TEACHER' AND t.entity='peer_review' AND t.entity_id=n.entity_id) THEN 'shared-drafts'
       WHEN workspace='ADMIN' AND entity_type IN ('document','question') AND kind='REVIEW_REQUESTED' THEN 'content-review'
       WHEN workspace='ADMIN' AND entity_type='teacher_request' AND kind='ADMIN_REQUEST' THEN 'users'
       WHEN workspace='HEAD_OF_DEPARTMENT' AND entity_type='peer_review' AND kind='REVIEW_REQUESTED' THEN 'dashboard'
       WHEN entity_type='parent_link' AND kind IN ('REVIEW_REQUESTED','ADMIN_REQUEST') THEN 'parent-link-reviews'
      END task_tab,
      CASE WHEN read_at IS NOT NULL THEN NULL
       WHEN workspace='STUDENT' THEN CASE
        WHEN entity_type='assignment' AND kind<>'ASSIGNMENT_OVERDUE' AND EXISTS(SELECT 1 FROM assignment_targets t JOIN learning_assignments a ON a.id=t.assignment_id WHERE t.student_id=:user AND a.id=n.entity_id AND a.classroom_id IN (SELECT id FROM member_rooms)) THEN 'assignments'
        WHEN entity_type='school_notice' AND EXISTS(SELECT 1 FROM school_notices x WHERE x.id=n.entity_id AND x.classroom_id IN (SELECT id FROM member_rooms) AND ((x.target_student_ids IS NOT NULL AND x.target_student_ids @> jsonb_build_array(CAST(:user AS text))) OR (x.target_student_ids IS NULL AND (x.student_id IS NULL OR x.student_id=:user)))) THEN 'dashboard'
        WHEN entity_type='classroom' AND entity_id IN (SELECT id FROM member_rooms) THEN 'dashboard'
        WHEN entity_type='join_request' AND EXISTS(SELECT 1 FROM class_join_requests x WHERE x.id=n.entity_id AND x.student_id=:user) THEN 'dashboard'
        WHEN entity_type='student_document' AND EXISTS(SELECT 1 FROM teaching_documents d JOIN classrooms c ON c.grade=d.grade AND c.textbook=d.textbook WHERE d.id=n.entity_id AND c.id IN (SELECT id FROM member_rooms) AND d.status='PUBLISHED' AND COALESCE(d.source_url,'')<>'' AND COALESCE(d.usage_rights,'')<>'') THEN 'library'
        WHEN entity_type='library_attempt' AND EXISTS(SELECT 1 FROM library_attempts a JOIN teaching_documents d ON d.id=a.document_id WHERE a.id=n.entity_id AND a.student_id=:user AND d.status='PUBLISHED') THEN 'library' END
       WHEN workspace='SUBJECT_TEACHER' THEN CASE
        WHEN entity_type='assignment' AND EXISTS(SELECT 1 FROM learning_assignments a WHERE a.id=n.entity_id AND a.classroom_id IN (SELECT id FROM own_rooms)) THEN 'assignments'
        WHEN entity_type='document' AND EXISTS(SELECT 1 FROM teaching_documents d WHERE d.id=n.entity_id AND d.owner_id=:user AND d.status='PUBLISHED') THEN 'ai-assistant'
        WHEN entity_type='shared_draft' AND EXISTS(SELECT 1 FROM quiz_drafts d WHERE d.id=n.entity_id AND d.owner_id=:user) THEN 'shared-drafts'
        WHEN entity_type='staff_assignment' AND entity_id IN (SELECT id FROM duties) THEN 'classes' END
       WHEN workspace='ADMIN' THEN CASE entity_type WHEN 'admin_account' THEN 'users' WHEN 'admin_staff' THEN 'staff-duties' WHEN 'admin_policy' THEN 'role-permissions' WHEN 'audit' THEN 'operations' END
       WHEN workspace IN ('HOMEROOM_TEACHER','HEAD_OF_DEPARTMENT') AND entity_type='staff_assignment' AND entity_id IN (SELECT id FROM duties) THEN 'dashboard'
       WHEN workspace='PARENT' AND entity_type='family_notice' AND EXISTS(
        SELECT 1 FROM school_notices x JOIN parent_student_links p ON p.classroom_id=x.classroom_id
        JOIN classroom_students m ON m.student_id=p.student_id AND m.classroom_id=p.classroom_id AND m.is_active
        WHERE x.id=n.entity_id AND p.parent_id=:user AND p.status='APPROVED' AND
          ((x.target_student_ids IS NOT NULL AND x.target_student_ids @> jsonb_build_array(p.student_id::text))
           OR (x.target_student_ids IS NULL AND (x.student_id IS NULL OR x.student_id=p.student_id)))) THEN 'parent-notices'
       WHEN workspace='PARENT' AND entity_type='family_request' AND EXISTS(SELECT 1 FROM parent_student_links p WHERE p.id=n.entity_id AND p.parent_id=:user) THEN 'dashboard'
       WHEN workspace='PARENT' AND entity_type='family_link' AND EXISTS(SELECT 1 FROM parent_student_links p JOIN classroom_students s ON s.student_id=p.student_id AND s.classroom_id=p.classroom_id WHERE p.id=n.entity_id AND p.parent_id=:user AND p.status='APPROVED' AND s.is_active) THEN 'dashboard'
      END info_tab
      FROM notifications n WHERE n.recipient_id=:user),
    classified AS (SELECT n.*,(task_tab IS NOT NULL) is_task,
      EXISTS(SELECT 1 FROM tasks t WHERE t.scope=n.workspace AND t.tab=n.task_tab AND t.entity=CASE WHEN n.entity_type='shared_draft' THEN 'peer_review' ELSE n.entity_type END AND t.entity_id=n.entity_id) task_pending,
      (task_tab IS NULL AND kind NOT IN ('ASSIGNMENT_CREATED','ASSIGNMENT_DUE','CLASS_JOIN_REQUESTED','REVIEW_REQUESTED','ADMIN_REQUEST','ESSAY_SUBMITTED') AND EXISTS(SELECT 1 FROM tabs t WHERE t.scope=n.workspace AND t.tab=n.info_tab)) info_valid,
      row_number() OVER(PARTITION BY workspace,entity_type,entity_id,task_tab ORDER BY created_at DESC,id DESC) task_rank
      FROM labeled n WHERE CAST(:active_scope AS text) IS NULL OR n.workspace=:active_scope),
    inbox AS MATERIALIZED (SELECT *,((is_task AND task_pending AND task_rank=1) OR (NOT is_task AND info_valid AND read_at IS NULL)) attention FROM classified),
    badge_rows AS (SELECT t.scope,t.tab,
       (SELECT count(*) FROM tasks x WHERE x.scope=t.scope AND x.tab=t.tab) tasks,
       (SELECT count(*) FROM inbox n WHERE n.workspace=t.scope AND n.info_tab=t.tab AND n.info_valid AND NOT n.is_task AND n.read_at IS NULL) unread FROM tabs t),
    stats AS (SELECT count(*) FILTER(WHERE NOT is_task AND info_valid AND read_at IS NULL) information_unread_count,
       count(*) FILTER(WHERE is_task AND task_pending AND task_rank=1) pending_task_count,
       count(*) FILTER(WHERE attention AND read_at IS NULL) unseen_count,
       md5(COALESCE(sum(hashtextextended(id::text||COALESCE(read_at::text,'')||is_task::text||task_pending::text||info_valid::text,0)::numeric)::text,'')||COALESCE(max(created_at)::text,'')) cursor FROM inbox)
    """.replace('TASK_SQL',' UNION ALL '.join(tasks))
    return sql,params

SUMMARY="""SELECT to_jsonb(s) stats,COALESCE((SELECT jsonb_agg(to_jsonb(b)) FROM badge_rows b),'[]'::jsonb) badges,
 (SELECT md5(COALESCE(string_agg(scope||tab||entity||entity_id::text,',' ORDER BY scope,tab,entity,entity_id),'')) FROM tasks) task_cursor FROM stats s"""

def summary_result(row):
    stats=dict(row['stats']);cursor=stats.pop('cursor');badges={}
    for b in row['badges']:
        # info_valid excludes task notifications, so these counts do not overlap.
        task_only=b['unread']==0
        badges.setdefault(b['scope'],{})[b['tab']]={'tasks':b['tasks'],'unread':b['unread'],'total':b['tasks']+b['unread'],'task_only':task_only}
    result={**stats,'unread_count':stats['information_unread_count']+stats['pending_task_count'],'badges':badges}
    result['revision']=hashlib.sha256(json.dumps([result,cursor,row['task_cursor']],sort_keys=True,default=str).encode()).hexdigest()
    return result

async def summary(db,user,scope=None):
    sql,params=await projection(db,user,scope)
    return summary_result((await db.execute(text(sql+SUMMARY),params)).mappings().one())

async def listing(db,user,*,page,page_size,state,active_only,unread_only,scope=None):
    sql,params=await projection(db,user,scope)
    where=['true']
    if active_only:where.append('attention')
    if unread_only or state=='unread':where.append('read_at IS NULL')
    elif state=='read':where.append('read_at IS NOT NULL')
    elif state=='pending':where.append('is_task AND task_pending AND task_rank=1')
    elif state=='completed':where.append('is_task AND NOT task_pending')
    sql+=', filtered AS (SELECT * FROM inbox WHERE '+ ' AND '.join(where)+'), paged AS (SELECT id,kind,title,body,read_at,created_at,is_task,task_pending FROM filtered ORDER BY created_at DESC,id DESC LIMIT :limit OFFSET :offset) '
    sql+=SUMMARY.removesuffix(' FROM stats s')+",(SELECT count(*) FROM filtered) total,COALESCE((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.created_at DESC,p.id DESC) FROM paged p),'[]'::jsonb) items FROM stats s"
    row=(await db.execute(text(sql),dict(params,limit=page_size,offset=(page-1)*page_size))).mappings().one()
    return {**summary_result(row),'items':row['items'],'total':row['total'],'page':page,'page_size':page_size}

async def item_state(db,user,id,scope=None):
    sql,params=await projection(db,user,scope)
    return (await db.execute(text(sql+'SELECT id,is_task,task_pending FROM inbox WHERE id=:id'),dict(params,id=id))).mappings().one()

async def mark_related(db,user,row,scope=None):
    sql,params=await projection(db,user,scope)
    sql+=", changed AS (UPDATE notifications SET read_at=COALESCE(read_at,now()) WHERE recipient_id=:user AND (CAST(:active_scope AS text) IS NULL OR workspace=:active_scope) AND (id=:id OR id IN (SELECT x.id FROM inbox x JOIN inbox y ON y.id=:id WHERE x.is_task AND y.is_task AND x.workspace=y.workspace AND x.entity_type=y.entity_type AND x.entity_id=y.entity_id)) RETURNING id) SELECT is_task,task_pending FROM inbox WHERE id=:id"
    return (await db.execute(text(sql),dict(params,id=row.id))).mappings().one()

async def navigation_badges(db,user,*,with_notifications=False):
    if with_notifications:raise ValueError('Use paginated inbox projection instead of loading history')
    return (await summary(db,user))['badges']
