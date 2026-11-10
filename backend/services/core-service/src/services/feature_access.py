"""Role feature switches supplement, never replace, ownership and role guards."""
from fastapi import HTTPException
from sqlalchemy import text
from src.services.workspaces import LABELS, validate_workspace
ROLES=list(LABELS)
FEATURES={
 'documents':('Biên soạn tài liệu và bản thảo',['SUBJECT_TEACHER','ADMIN']),
 'questions':('Ngân hàng câu hỏi',['SUBJECT_TEACHER','ADMIN']),
 'curriculum':('Thêm và sửa danh mục chủ đề',['SUBJECT_TEACHER','ADMIN']),
 'assignments':('Giao bài và xem bài được giao',['SUBJECT_TEACHER','STUDENT','ADMIN']),
 'reports':('Báo cáo lớp bộ môn',['SUBJECT_TEACHER','ADMIN']),
 'homeroom':('Quản lý lớp chủ nhiệm, liên kết gia đình',['HOMEROOM_TEACHER']),
 'notices':('Gửi thông báo gia đình',['HOMEROOM_TEACHER']),
 'family':('Liên kết và xem tiến độ con',['PARENT']),
 'peer_review':('Thẩm định đề và báo cáo tổ',['HEAD_OF_DEPARTMENT']),
 'shared_drafts':('Gửi đề dùng chung',['SUBJECT_TEACHER']),
 'cat':('Kiểm tra thích ứng',['STUDENT']),
 'student':('Tự học, sổ tay và gợi ý học tập',['STUDENT']),
 'users':('Quản lý tài khoản và xác minh',['ADMIN']),
 'classrooms':('Quản lý lớp và phân công',['ADMIN']),
 'publication':('Duyệt, thu hồi học liệu',['ADMIN']),
 'operations':('Nhật ký và vận hành',['ADMIN']),
}
def feature_for(path,method):
 p=path.removeprefix('/api/v1')
 if p.startswith('/admin/role-permissions') or p.startswith('/auth/'):return None
 if p.startswith('/catalog'):return 'curriculum' if method!='GET' else None
 if p.startswith('/topics'):return 'curriculum' if method not in ('GET','HEAD') else None
 for prefix,key in [
 ('/assistant','student'),('/rag/admin','publication'),('/rag/manage','documents'),('/rag/assets','student'),('/rag/visual-assist','student'),('/rag/visual-explain','student'),('/rag/visual-query','student'),('/library','student'),('/teacher/library/submissions','reports'),('/teacher/library','documents'),
 ('/teacher/documents','documents'),('/teacher/lesson-plans','documents'),('/teacher/lesson-plan-ai','documents'),('/teacher/slide-decks','documents'),('/teacher/live-rooms','assignments'),('/teacher/timetable','assignments'),('/admin/timetable','operations'),('/questions','questions'),
 ('/teacher/shared-drafts','shared_drafts'),('/department','peer_review'),
 ('/homeroom/broadcast-notice','notices'),('/homeroom','homeroom'),('/parent','family'),
 ('/teacher/quiz-assignments','assignments'),('/student/quiz-assignments','assignments'),
 ('/teacher/remedial-assignments','assignments'),('/teacher/exam-matrix','assignments'),('/teacher/assignments','assignments'),('/student/assignments','assignments'),('/learning/library','student'),('/teacher/overview','reports'),('/teacher','reports'),('/cat','cat'),
 ('/student','student'),('/recommendation','student'),
 ('/admin/staff-assignments','classrooms'),('/admin/classrooms','classrooms'),
 ('/admin/users','users'),('/admin/teacher-role-requests','users'),('/admin/parent-links','users'),
 ('/admin/content-review','publication'),('/admin/documents','publication'),('/admin/questions','publication'),('/admin','operations')]:
  if p==prefix or p.startswith(prefix+'/'):return key
 return None

async def config(db,lock=False):
 row=(await db.execute(text('SELECT version, rules FROM role_feature_policy WHERE id=1'+(' FOR UPDATE' if lock else '')))).mappings().one()
 return row

async def enforce(db,user,request):
 feature=feature_for(request.url.path,request.method)
 if not feature:return
 role=request.headers.get('X-Active-Role') or ('SUBJECT_TEACHER' if user.role=='TEACHER' else user.role)
 if request.headers.get('X-Active-Role'):await validate_workspace(db,user,role)
 # Legacy guards still enforce eligibility and ownership, including read-only public APIs.
 if role not in FEATURES[feature][1]:return
 policy=await config(db)
 if policy['rules'].get(role,{}).get(feature,True) is False:
  raise HTTPException(403,'Vai trò hiện tại đã bị tắt chức năng: '+FEATURES[feature][0])
