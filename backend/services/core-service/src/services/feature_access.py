"""Role feature switches supplement, never replace, ownership and role guards."""
import time
from fastapi import HTTPException
from sqlalchemy import text
from src.services.workspaces import LABELS, validate_workspace
ROLES=[role for role in LABELS if role!='HOMEROOM_TEACHER']
FEATURES={
 'lesson_plans':('Giáo án và kế hoạch bài dạy',['SUBJECT_TEACHER','ADMIN']),
 'slides':('Soạn và xuất trình chiếu',['SUBJECT_TEACHER','ADMIN']),
 'live_classes':('Phòng học trực tuyến',['SUBJECT_TEACHER','ADMIN']),
 'timetable':('Thời khóa biểu',['SUBJECT_TEACHER','ADMIN']),
 'assistant':('Trợ lý hội thoại',['STUDENT','SUBJECT_TEACHER']),
 'scanner':('Quét ảnh tư liệu',['STUDENT']),
 'documents':('Biên soạn tài liệu và bản thảo',['SUBJECT_TEACHER','ADMIN']),
 'questions':('Ngân hàng câu hỏi',['SUBJECT_TEACHER','ADMIN']),
 'curriculum':('Thêm và sửa danh mục chủ đề',['SUBJECT_TEACHER','ADMIN']),
 'assignments':('Giao bài và xem bài được giao',['SUBJECT_TEACHER','STUDENT','ADMIN']),
 'reports':('Báo cáo lớp phụ trách',['SUBJECT_TEACHER','ADMIN']),
 'homeroom':('Quản lý học sinh và gia đình',['SUBJECT_TEACHER']),
 'parent_link_review':('Duyệt liên kết phụ huynh',['SUBJECT_TEACHER','ADMIN']),
 'notices':('Gửi thông báo gia đình',['SUBJECT_TEACHER']),
 'family':('Liên kết và xem tiến độ con',['PARENT']),
 'shared_drafts':('Gửi đề dùng chung',['SUBJECT_TEACHER']),
 'cat':('Kiểm tra thích ứng',['STUDENT']),
 'student':('Tự học, sổ tay và gợi ý học tập',['STUDENT']),
 'users':('Quản lý tài khoản và xác minh',['ADMIN']),
 'classrooms':('Quản lý lớp và phân công',['ADMIN']),
 'publication':('Duyệt, thu hồi học liệu',['ADMIN']),
 'operations':('Nhật ký và vận hành',['ADMIN']),
}
# Business-supported delegation, by actual workspace. A checkbox is never
# authority for a different role or for personal/family/admin workflows.
CROSS_WORKSPACES={
 'notices':('ADMIN',),
}
CROSS_REASONS={
 'documents':'Biên soạn nguồn chỉ dành cho giáo viên và quản trị viên; học sinh, phụ huynh dùng học liệu đã duyệt.',
 'questions':'Ngân hàng đáp án chỉ dành cho giáo viên và quản trị viên.',
 'reports':'Báo cáo lớp dành cho nhân sự phụ trách; học sinh và phụ huynh xem kết quả cá nhân hoặc của con.',
 'parent_link_review':'Xác minh liên kết gia đình dành cho nhân sự nhà trường được cấp phạm vi lớp.',
 'notices':'Gửi thông báo gia đình dành cho nhân sự nhà trường được cấp phạm vi lớp.',
}

def eligible_roles(feature):
 if feature not in FEATURES:return []
 return list(dict.fromkeys([*FEATURES[feature][1],*CROSS_WORKSPACES.get(feature,())]))

def feature_allowed(workspace,feature):
 return workspace in ROLES and workspace in eligible_roles(feature)

def restriction_reason(feature):
 if feature in CROSS_REASONS:return CROSS_REASONS[feature]
 if feature in ('users','classrooms','publication','operations'):return 'Nghiệp vụ quản trị chỉ sử dụng trong workspace Quản trị viên; không cấp chéo.'
 if feature=='family':return 'Liên kết và xem thông tin của con phải dùng workspace Phụ huynh với liên kết đã xác minh.'
 if feature in ('student','cat','scanner'):return 'Hoạt động học và kết quả cá nhân sử dụng trong workspace Học sinh.'
 return 'Chức năng này giữ đúng workspace nghiệp vụ gốc, không cấp chéo.'

INHERITS={'lesson_plans':'documents','slides':'documents','live_classes':'assignments',
 'timetable':'assignments','assistant':'student','scanner':'student'}

def feature_for(path,method):
 p=path.removeprefix('/api/v1')
 if p.startswith('/admin/role-permissions') or p.startswith('/auth/'):return None
 if p.startswith('/school/parent-link-reviews') or (p.startswith('/homeroom/parent-links/') and p.endswith('/review')) or p.startswith('/admin/parent-links'):return 'parent_link_review'
 for prefix,key in [('/teacher/lesson-plans','lesson_plans'),('/teacher/lesson-plan-ai','lesson_plans'),
  ('/teacher/slide-decks','slides'),('/teacher/live-rooms','live_classes'),('/teacher/timetable','timetable'),
  ('/admin/timetable','timetable'),('/department/timetable','timetable'),('/assistant','assistant'),('/rag/visual-query','scanner'),
  ('/rag/visual-assist','scanner'),('/rag/visual-explain','scanner'),('/rag/scanner/assets','scanner')]:
  if p==prefix or p.startswith(prefix+'/'):return key
 if p.startswith('/catalog'):return 'curriculum' if method!='GET' else None
 if any(p==prefix or p.startswith(prefix+'/') for prefix in ('/chapters','/lessons','/curriculum-topics')):return 'curriculum' if method not in ('GET','HEAD') else None
 if p.startswith('/school/class-join-requests'):return 'homeroom'
 if p.startswith('/topics'):return 'curriculum' if method not in ('GET','HEAD') else None
 for prefix,key in [
 ('/assistant','student'),('/rag/admin','publication'),('/rag/manage','documents'),('/rag/assets','student'),('/rag/visual-assist','student'),('/rag/visual-explain','student'),('/rag/visual-query','student'),('/library','student'),('/teacher/library','documents'),
 ('/teacher/documents','documents'),('/teacher/lesson-plans','documents'),('/teacher/lesson-plan-ai','documents'),('/teacher/slide-decks','documents'),('/teacher/live-rooms','assignments'),('/teacher/timetable','assignments'),('/admin/timetable','operations'),('/questions','questions'),
 ('/teacher/shared-drafts','shared_drafts'),('/admin/shared-reviews','publication'),
 ('/homeroom/broadcast-notice','notices'),('/homeroom/notices','notices'),('/homeroom','homeroom'),('/parent','family'),
 ('/teacher/quiz-assignments','assignments'),('/student/quiz-assignments','assignments'),
 ('/teacher/remedial-assignments','assignments'),('/teacher/exam-matrix','assignments'),('/teacher/assignments','assignments'),('/student/assignments','assignments'),('/learning/library','student'),('/teacher/overview','reports'),('/teacher','reports'),('/cat','cat'),
 ('/student','student'),('/recommendation','student'),
 ('/admin/staff-assignments','classrooms'),('/admin/classrooms','classrooms'),
 ('/admin/users','users'),('/admin/teacher-role-requests','users'),('/admin/parent-links','users'),
 ('/admin/content-review','publication'),('/admin/documents','publication'),('/admin/questions','publication'),('/admin','operations')]:
  if p==prefix or p.startswith(prefix+'/'):return key
 return None

_CONFIG_CACHE: tuple[float, dict] | None = None
_CONFIG_TTL_SECONDS = 15.0

def invalidate_config_cache():
 global _CONFIG_CACHE
 _CONFIG_CACHE=None

async def config(db,lock=False):
 global _CONFIG_CACHE
 if lock:
  _CONFIG_CACHE=None
  row=(await db.execute(text('SELECT version, rules FROM role_feature_policy WHERE id=1 FOR UPDATE'))).mappings().one()
  return row
 now_ts=time.monotonic()
 if _CONFIG_CACHE and now_ts-_CONFIG_CACHE[0]<_CONFIG_TTL_SECONDS:
  return _CONFIG_CACHE[1]
 row=dict((await db.execute(text('SELECT version, rules FROM role_feature_policy WHERE id=1'))).mappings().one())
 _CONFIG_CACHE=(now_ts,row)
 return row

def feature_enabled(rules,role,feature):
 if not feature_allowed(role,feature):return False
 value=rules.get(role,{}).get(feature)
 if role=='SUBJECT_TEACHER':
  old=rules.get('HOMEROOM_TEACHER')
  if old is not None:
   if feature=='homeroom':return old.get(feature,True)
   if feature in ('documents','questions','reports'):
    return (value if value is not None else True) or old.get(feature,False)
   if feature in ('notices','parent_link_review'):
    return bool(value) or old.get(feature,old.get('homeroom',True) if feature=='parent_link_review' else True)
  elif feature in ('notices','parent_link_review') and value is None:
   return False
 if value is not None:return value
 # Newly supported policy cells are off. This function is only a switch;
 # endpoint role guards and per-account object scopes remain mandatory.
 if role not in FEATURES[feature][1]:return False
 if feature in INHERITS:return rules.get(role,{}).get(INHERITS[feature],True)
 if feature=='parent_link_review':
  return role=='ADMIN'
 return True

async def enforce(db,user,request):
 feature=feature_for(request.url.path,request.method)
 if not feature:return
 role=request.headers.get('X-Active-Role') or ('SUBJECT_TEACHER' if user.role=='TEACHER' else user.role)
 if request.headers.get('X-Active-Role'):await validate_workspace(db,user,role)
 # Legacy guards still enforce eligibility and ownership, including read-only public APIs.
 if role not in FEATURES[feature][1]:return
 policy=await config(db)
 if not feature_enabled(policy['rules'],role,feature):
  raise HTTPException(403,'Vai trò hiện tại đã bị tắt chức năng: '+FEATURES[feature][0])
