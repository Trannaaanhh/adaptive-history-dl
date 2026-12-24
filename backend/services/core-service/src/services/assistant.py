from src.services.workspace_grants import FeatureActor, authorize_feature
"""Allowlisted tools, DB ownership and human confirmation; model output is never authority."""
import hashlib,json,unicodedata,uuid
from datetime import datetime,timezone,timedelta
from types import SimpleNamespace
from fastapi import HTTPException
from pydantic import BaseModel,Field,ConfigDict
from sqlalchemy import select,func,text
from src.models.assistant import AssistantSession,AssistantTask
from src.models.entities import User,Classroom,ClassroomStudent,LearningAssignment,AssignmentTarget,StudentNotebookNote,Question,HistoricalTopic,CATSession,QuestionOption
from src.models.workflows import TeachingDocument,QuizDraft,AssignmentQuiz,QuestionProvenance
from src.services.school import teaching_class_ids,owned_class,audit
from src.services.publication import available_question
from src.services.feature_access import enforce

def now():return datetime.now(timezone.utc)
def normalized(text):return ' '.join(''.join(c for c in unicodedata.normalize('NFD',text.casefold()) if unicodedata.category(c)!='Mn').replace('đ','d').strip(' .!?,').split())
def digest(value):return hashlib.sha256(json.dumps(value,sort_keys=True,ensure_ascii=False,default=str).encode()).hexdigest()

async def valid_session(db,user,sid,lock=False,allow_expired=False):
    q=select(AssistantSession).where(AssistantSession.id==sid,AssistantSession.user_id==user.id)
    if lock:q=q.with_for_update()
    s=await db.scalar(q)
    if not s:raise HTTPException(404,'Không tìm thấy hội thoại của bạn')
    if not user.is_active or user.status=='LOCKED' or user.token_version!=s.token_version:raise HTTPException(401,'Phiên đăng nhập đã bị thu hồi')
    if not allow_expired and s.expires_at<=now():
        s.expires_at=now()+timedelta(hours=24)
    from src.services.workspaces import validate_workspace
    await validate_workspace(db,user,s.workspace)
    if isinstance(user,FeatureActor) and user.workspace!=s.workspace:raise HTTPException(404,'Hội thoại thuộc workspace khác')
    await authorize_feature(db,user.user if isinstance(user,FeatureActor) else user,s.workspace,'assistant')
    return s

async def verify_sources(db,user,ids):
    if not ids or user.role!='STUDENT':return
    ids=set(ids)
    accessible=set(str(x) for x in (await db.scalars(select(TeachingDocument.id).where(TeachingDocument.id.in_([uuid.UUID(x) for x in ids]),TeachingDocument.status=='PUBLISHED'))).all())
    if accessible!=ids:raise HTTPException(409,'Nguồn đã bị thu hồi; bắt đầu yêu cầu mới để tra cứu lại')

async def policy(db,user,session,path,method='GET'):
    await enforce(db,user,SimpleNamespace(url=SimpleNamespace(path='/api/v1'+path),method=method,headers={'X-Active-Role':session.workspace}))

async def assessment_guard(db,user):
    if user.role!='STUDENT':return
    cat=await db.scalar(select(CATSession.id).where(CATSession.student_id==user.id,CATSession.status=='IN_PROGRESS').limit(1))
    quiz=await db.scalar(select(AssignmentTarget.id).where(AssignmentTarget.student_id==user.id,AssignmentTarget.status!='COMPLETED',AssignmentTarget.started_at.is_not(None)).limit(1))
    if not (cat or quiz):
        quiz=await db.scalar(text("""
            SELECT EXISTS (
                SELECT 1 FROM library_quiz_attempts a
                JOIN teaching_documents d ON d.id=a.document_id AND d.status='PUBLISHED'
                JOIN library_metadata m ON m.document_id=d.id
                WHERE a.student_id=:student AND a.submitted_at IS NULL
                  AND a.version=concat(d.sha256, ':', m.version)
            )
        """),{'student':user.id})
    if cat or quiz:raise HTTPException(409,'Đang trong phiên kiểm tra: chỉ tra cứu nhiệm vụ/thời gian, không giải thích nội dung hoặc lưu gợi ý đáp án')

# This is also the complete tool contract sent to Gemini. No arbitrary SQL/URL/API execution.
TOOL_SPECS=[
 ('list_classes','Danh sách lớp thực thuộc quyền tài khoản',{}),
 ('list_tasks','Bài đã giao/nhiệm vụ thực, không chứa đáp án',{}),
 ('list_notices','Thông báo trong lớp dành cho chính học sinh',{}),
 ('class_report','Báo cáo và heatmap lớp được phân công',{'classroom_id':{'type':'string'}}),
 ('find_sources','Tìm tài liệu nội bộ do giáo viên tải lên hoặc học liệu đã xuất bản',{'query':{'type':'string'}}),
 ('search_external_sources','Tra cứu nguồn tham khảo bên ngoài (Wikipedia tiếng Việt/Anh) và trả về tóm tắt kèm ref link URL thật để trích dẫn',{'query':{'type':'string'},'limit':{'type':'integer'}}),
 ('export_document','Tạo và xuất file tài liệu (.docx, .md hoặc .txt) cho giáo viên tải về máy (giáo án, đề cương, tóm tắt, phiếu bài tập) kèm mục link trích dẫn tham khảo',{'title':{'type':'string'},'content':{'type':'string','description':'Nội dung tài liệu bằng tiếng Việt (hỗ trợ tiêu đề #, ##, gạch đầu dòng -)'},'format':{'type':'string','enum':['docx','md','txt']},'references':{'type':'array','items':{'type':'object','properties':{'title':{'type':'string'},'url':{'type':'string'}}}}}),
 ('open_source','Mở học liệu đã xuất bản theo yêu cầu, không giải thích hoặc làm bài hộ',{'document_id':{'type':'string'}}),
 ('read_source','Đọc nguồn có dẫn chứng; chỉ giải thích dữ kiện trong nguồn',{'document_id':{'type':'string'}}),
 ('find_topics','Liệt kê chủ đề từ DB khi giáo viên chưa biết tên/mã hoặc muốn chọn. Bỏ query để xem tất cả; tìm theo tên hoặc mã. Dùng offset để xem tiếp.',{'query':{'type':'string'},'offset':{'type':'integer'}}),
 ('prepare_exam','Chuẩn bị đề từ câu đủ điều kiện; cần classroom_id topic_id title count duration_minutes; không tự giao',{'classroom_id':{'type':'string'},'topic_id':{'type':'string'},'title':{'type':'string'},'count':{'type':'integer'},'duration_minutes':{'type':'integer'},'due_at':{'type':'string','description':'ISO8601 có múi giờ; bỏ qua khi không có hạn nộp'}}),
 ('generate_draft','Tạo bản nháp từ nguồn giáo viên, chạy nền; không xuất bản/giao',{'document_ids':{'type':'array','items':{'type':'string'}},'count':{'type':'integer'},'guidance':{'type':'string'}}),
 ('read_draft','Đọc bản nháp thuộc giáo viên để rà soát bằng lời',{'draft_id':{'type':'string'}}),
 ('replace_draft_question','Thay một câu nháp theo yêu cầu giáo viên; cần đối chiếu nguồn',{'draft_id':{'type':'string'},'index':{'type':'integer'},'question':{'type':'object','properties':{k:{'type':'string'} for k in ['content','explanation','cognitive_level','document_id','chunk_id','source_quote']}|{'options':{'type':'array','items':{'type':'string'}},'correct_index':{'type':'integer'}}}}),
 ('submit_draft','Gửi câu nháp giáo viên đã rà soát sang hàng đợi admin; không tự duyệt',{'draft_id':{'type':'string'}}),
 ('prepare_from_draft','Chuẩn bị giao một đề đã được duyệt đúng phiên bản',{'draft_id':{'type':'string'},'classroom_id':{'type':'string'},'title':{'type':'string'},'duration_minutes':{'type':'integer'},'due_at':{'type':'string'}}),
 ('task_status','Theo dõi tác vụ của mình',{'task_id':{'type':'string'}}),
 ('open_assignment','Mở bài được giao; không bắt đầu đồng hồ hay làm/nộp hộ',{'assignment_id':{'type':'string'}}),
 ('get_recommendations','Gợi ý ôn từ mastery thử nghiệm và DAG',{}),
 ('prepare_note','Chuẩn bị ghi chú, chờ người học nói Đồng ý lưu',{'title':{'type':'string'},'content':{'type':'string'}}),
]
TEACHER_TOOLS={'class_report','list_classes','list_tasks','find_sources','read_source','search_external_sources','export_document','find_topics','prepare_exam','generate_draft','read_draft','replace_draft_question','submit_draft','prepare_from_draft','task_status'}
STUDENT_TOOLS={'list_notices','list_classes','list_tasks','find_sources','read_source','get_recommendations','prepare_note','task_status'}
def native_tool_role(user,workspace):
    # SELF conversation delegation is not authority for a workflow mutation.
    return user.role if (user.role=='TEACHER' and workspace=='SUBJECT_TEACHER') or (user.role=='STUDENT' and workspace=='STUDENT') else ''

def declarations(role):
    if role not in ('STUDENT','TEACHER'):return []
    allowed=TEACHER_TOOLS if role=='TEACHER' else STUDENT_TOOLS
    required={'find_topics':[],'search_external_sources':['query'],'export_document':['title','content'],'prepare_exam':['classroom_id','topic_id','title','count','duration_minutes'],'generate_draft':['document_ids','count'],'prepare_from_draft':['draft_id','classroom_id','title','duration_minutes']}
    return [{'name':n,'description':d,'parameters':{'type':'object','properties':p,'required':required.get(n,list(p))}} for n,d,p in TOOL_SPECS if n in allowed]

class Exam(BaseModel):
    model_config=ConfigDict(extra='forbid')
    classroom_id:uuid.UUID
    topic_id:uuid.UUID|None=None
    title:str=Field(min_length=1,max_length=200)
    count:int=Field(default=10,ge=1,le=100)
    duration_minutes:int=Field(ge=1,le=180)
    due_at:datetime|None=None
    draft_id:uuid.UUID|None=None

async def preview(db,user,s,payload):
    from src.services.quiz_assignments import snapshot_questions
    from src.api.v1.quiz_assignments import QuizAssignmentInput
    room=await owned_class(db,user,payload.classroom_id)
    if payload.draft_id:
        d=await owned_draft(db,user,payload.draft_id)
        if not d.saved_question_ids:raise HTTPException(409,'Đề chưa gửi duyệt')
        ids=[uuid.UUID(x) for x in d.saved_question_ids]
    else:
        if not payload.topic_id:raise HTTPException(422,'Cần chỉ rõ chủ đề')
        ids=list((await db.scalars(select(Question.id).where(Question.topic_id==payload.topic_id,available_question(user.id)).order_by(Question.id).limit(payload.count))).all())
        if len(ids)!=payload.count:raise HTTPException(422,f'Chưa đủ câu đủ điều kiện: cần {payload.count}, có {len(ids)}. Có thể giảm số câu hoặc tạo nháp từ nguồn rồi chờ duyệt.')
    data=QuizAssignmentInput(classroom_id=room.id,title=payload.title,question_ids=ids,duration_minutes=payload.duration_minutes,due_at=payload.due_at)
    if data.due_at and (data.due_at.tzinfo is None or data.due_at<=now()):raise HTTPException(422,'Hạn nộp cần múi giờ và ở tương lai')
    questions=await snapshot_questions(db,ids,user.id)
    members=sorted(str(x) for x in (await db.scalars(select(ClassroomStudent.student_id).where(ClassroomStudent.classroom_id==room.id,ClassroomStudent.is_active.is_(True)))).all())
    if not members:raise HTTPException(422,'Lớp chưa có học sinh hoạt động')
    body=data.model_dump(mode='json')
    facts={'questions':questions,'members':members,'class':str(room.id),'school_year':room.school_year}
    summary=f'Đề {data.title}; lớp {room.name}, năm học {room.school_year}; {len(ids)} câu; {data.duration_minutes} phút; {len(members)} học sinh; hạn nộp {data.due_at.isoformat() if data.due_at else "không đặt"}.'
    task=AssistantTask(session_id=s.id,user_id=user.id,request_id=str(uuid.uuid4()),kind='ASSIGN',status='AWAITING_CONFIRMATION',payload=body,result={'summary':summary,'fingerprint':digest(facts)})
    if s.pending_id:
        old=await db.get(AssistantTask,s.pending_id)
        if old and old.status=='AWAITING_CONFIRMATION':old.status='CANCELLED'
    db.add(task);await db.flush();s.pending_id=task.id;s.confirmation=None
    return {'task_id':str(task.id),'kind':'ASSIGN','status':task.status,'summary':summary,'questions':questions,'confirm_phrase':'Đồng ý giao','expires_in_seconds':300}

async def topic_options(db,user,query='',offset=0):
    from sqlalchemy import or_
    query=str(query or '').strip()[:150]
    if type(offset) is not int or offset<0:raise HTTPException(422,'Vị trí danh sách chủ đề không hợp lệ')
    # Search literally: a percent/underscore in a teacher's text is not a SQL wildcard.
    term='%'+query.replace('\\','\\\\').replace('%','\\%').replace('_','\\_')+'%'
    condition=or_(HistoricalTopic.title.ilike(term,escape='\\'),HistoricalTopic.code.ilike(term,escape='\\'))
    total=await db.scalar(select(func.count()).select_from(HistoricalTopic).where(condition))
    rows=(await db.scalars(select(HistoricalTopic).where(condition).order_by(HistoricalTopic.code,HistoricalTopic.id).offset(offset).limit(20))).all()
    counts=dict((await db.execute(select(Question.topic_id,func.count()).where(Question.topic_id.in_([x.id for x in rows]),available_question(user.id)).group_by(Question.topic_id))).all()) if rows else {}
    return {'topics':[{'selection_number':offset+i+1,'id':str(x.id),'code':x.code,'title':x.title,'eligible_question_count':counts.get(x.id,0)} for i,x in enumerate(rows)],
            'query':query,'total':total,'offset':offset,'next_offset':offset+len(rows) if offset+len(rows)<total else None,
            'message':'Chọn theo số thứ tự hoặc tên trong danh sách này; trợ lý tự tra ID, không cần nhớ mã. Số câu chỉ tính câu đủ điều kiện sử dụng, không phải toàn bộ câu nháp.' if rows else 'Chưa có chủ đề phù hợp. Thử từ khóa ngắn hơn hoặc yêu cầu xem toàn bộ danh sách; không tự tạo chủ đề để thay thế.'}

async def owned_draft(db,user,did):
    d=await db.scalar(select(QuizDraft).where(QuizDraft.id==uuid.UUID(str(did)),QuizDraft.owner_id==user.id).with_for_update())
    if not d:raise HTTPException(404,'Không tìm thấy bản nháp của bạn')
    return d

async def execute_tool(db,user,s,name,args,call_id):
    allowed=TEACHER_TOOLS if user.role=='TEACHER' and s.workspace=='SUBJECT_TEACHER' else STUDENT_TOOLS if user.role=='STUDENT' and s.workspace=='STUDENT' else set()
    if name not in allowed:raise HTTPException(403,'Công cụ không được cấp quyền')
    feature='/teacher/quiz-assignments' if name in {'prepare_exam','prepare_from_draft','list_tasks','find_topics'} and user.role=='TEACHER' else '/teacher/documents' if user.role=='TEACHER' and name in {'generate_draft','read_draft','replace_draft_question','submit_draft','find_sources','read_source'} else '/teacher/overview' if user.role=='TEACHER' else '/student/assignments' if name in {'list_tasks','open_assignment'} else '/student/notes'
    await policy(db,user,s,feature,'POST' if name.startswith(('prepare','generate','submit','replace')) else 'GET')
    if name in {'read_source','open_source','get_recommendations','prepare_note'}:await assessment_guard(db,user)
    # Every new substantive request invalidates a previous spoken confirmation.
    if name in {'prepare_exam','prepare_from_draft'}:
        return await preview(db,user,s,Exam.model_validate(args))
    if name=='list_classes':
        ids=teaching_class_ids(user.id) if user.role=='TEACHER' else select(ClassroomStudent.classroom_id).where(ClassroomStudent.student_id==user.id,ClassroomStudent.is_active.is_(True))
        rows=(await db.scalars(select(Classroom).where(Classroom.id.in_(ids)).order_by(Classroom.name))).all()
        return {'classes':[{'id':str(x.id),'name':x.name,'grade':x.grade,'school_year':x.school_year} for x in rows]}
    if name=='class_report':
        from src.api.v1.teacher import get_teacher_overview
        await owned_class(db,user,uuid.UUID(args['classroom_id']))
        return await get_teacher_overview(class_id=uuid.UUID(args['classroom_id']),current_teacher=user,db=db)
    if name=='list_notices':
        from src.models.school import SchoolNotice
        from sqlalchemy import or_
        members=select(ClassroomStudent.classroom_id).where(ClassroomStudent.student_id==user.id,ClassroomStudent.is_active.is_(True))
        notices=(await db.scalars(select(SchoolNotice).where(SchoolNotice.classroom_id.in_(members),or_(SchoolNotice.student_id.is_(None),SchoolNotice.student_id==user.id)).order_by(SchoolNotice.created_at.desc()).limit(30))).all()
        return {'notices':[{'title':x.title,'body':x.body,'created_at':x.created_at.isoformat()} for x in notices]}
    if name=='list_tasks':
        if user.role=='TEACHER':
            rows=(await db.execute(select(LearningAssignment,func.count(AssignmentTarget.id),func.count(AssignmentTarget.id).filter(AssignmentTarget.status=='COMPLETED')).join(AssignmentTarget,AssignmentTarget.assignment_id==LearningAssignment.id).where(LearningAssignment.classroom_id.in_(teaching_class_ids(user.id))).group_by(LearningAssignment.id).order_by(LearningAssignment.created_at.desc()).limit(100))).all()
            return {'tasks':[{'assignment_id':str(a.id),'title':a.title,'classroom_id':str(a.classroom_id),'due_at':a.due_date.isoformat() if a.due_date else None,'recipients':n,'submitted':done} for a,n,done in rows]}
        q=select(LearningAssignment,AssignmentTarget).join(AssignmentTarget,AssignmentTarget.assignment_id==LearningAssignment.id)
        if user.role=='STUDENT':q=q.join(ClassroomStudent,(ClassroomStudent.classroom_id==LearningAssignment.classroom_id)&(ClassroomStudent.student_id==user.id)&ClassroomStudent.is_active.is_(True)).where(AssignmentTarget.student_id==user.id)
        else:q=q.where(LearningAssignment.classroom_id.in_(teaching_class_ids(user.id)))
        rows=(await db.execute(q.order_by(LearningAssignment.due_date.asc().nullslast(),LearningAssignment.created_at.desc()).limit(100))).all()
        return {'tasks':[{'assignment_id':str(a.id),'title':a.title,'classroom_id':str(a.classroom_id),'due_at':a.due_date.isoformat() if a.due_date else None,'status':t.status,'score':t.score,'deadline_at':t.deadline_at.isoformat() if t.deadline_at else None} for a,t in rows], 'limit':100}
    if name=='find_topics':
        return await topic_options(db,user,args.get('query',''),args.get('offset',0))
    if name in {'find_sources','read_source','open_source'}:
        q=select(TeachingDocument)
        q=q.where(TeachingDocument.owner_id==user.id) if user.role=='TEACHER' else q.where(TeachingDocument.status=='PUBLISHED',TeachingDocument.source_url.is_not(None))
        if name=='find_sources':q=q.where(TeachingDocument.title.ilike('%'+str(args.get('query',''))[:150]+'%')).order_by(TeachingDocument.title).limit(30)
        else:q=q.where(TeachingDocument.id==uuid.UUID(args['document_id']))
        docs=(await db.scalars(q)).all()
        if name in {'read_source','open_source'} and not docs:raise HTTPException(404,'Nguồn không được phép hoặc đã thu hồi')
        if name=='open_source':return {'navigation':{'tab':'library','documentId':str(docs[0].id)},'message':'Mở học liệu đã xuất bản'}
        return {'sources':[{'id':str(d.id),'title':d.title,'status':d.status,'source_url':d.source_url,'text':d.text[:18000] if name=='read_source' else None,'navigation':{'tab':'library','documentId':str(d.id)}} for d in docs]}
    if name=='generate_draft':
        from src.services.document_studio import GenerateRequest
        from src.api.v1.document_studio import owned_documents,reserve_generation
        count=int(args['count']);payload=GenerateRequest(document_ids=args['document_ids'],matrix={'UNDERSTAND':count},guidance=str(args.get('guidance',''))[:2000])
        await owned_documents(db,user,payload.document_ids);await reserve_generation(user)
        task=await db.scalar(select(AssistantTask).where(AssistantTask.session_id==s.id,AssistantTask.request_id==call_id))
        if task:return {'task_id':str(task.id),'status':task.status}
        task=AssistantTask(session_id=s.id,user_id=user.id,request_id=call_id,kind='GENERATE',status='QUEUED',payload=payload.model_dump(mode='json'))
        db.add(task);await db.flush()
        return {'task_id':str(task.id),'status':'QUEUED','dispatch':True}
    if name=='read_draft':
        d=await owned_draft(db,user,args['draft_id']);return {'draft_id':str(d.id),'questions':d.questions,'saved_question_ids':d.saved_question_ids}
    if name=='replace_draft_question':
        from src.services.document_studio import DraftQuestion,validate_sources
        from src.api.v1.document_studio import owned_documents
        d=await owned_draft(db,user,args['draft_id']);index=int(args['index'])
        if d.saved_question_ids:raise HTTPException(409,'Đề đã gửi; không sửa phiên bản đã gửi')
        if not 0<=index<len(d.questions):raise HTTPException(422,'Vị trí câu không tồn tại')
        docs=await owned_documents(db,user,[uuid.UUID(x) for x in d.document_ids]);questions=list(d.questions);questions[index]=DraftQuestion.model_validate(args['question']).model_dump(mode='json')
        validate_sources([DraftQuestion.model_validate(q) for q in questions],docs);d.questions=questions
        audit(db,user,'ASSISTANT_EDIT_DRAFT',d.id);return {'draft_id':str(d.id),'updated_index':index}
    if name=='submit_draft':
        d=await owned_draft(db,user,args['draft_id'])
        if d.saved_question_ids:return {'draft_id':str(d.id),'question_ids':d.saved_question_ids,'status':'WAITING_REVIEW'}
        if s.pending_id:
            old=await db.get(AssistantTask,s.pending_id)
            if old and old.status=='AWAITING_CONFIRMATION':old.status='CANCELLED'
        task=AssistantTask(session_id=s.id,user_id=user.id,request_id=call_id,kind='REVIEW',status='AWAITING_CONFIRMATION',payload={'draft_id':str(d.id),'fingerprint':digest(d.questions)},result={'summary':f'Gửi {len(d.questions)} câu trong bản nháp sang hàng đợi admin. Chưa giao bài cho lớp.'})
        db.add(task);await db.flush();s.pending_id=task.id;s.confirmation=None
        return {'task_id':str(task.id),'status':task.status,'summary':task.result['summary'],'questions':d.questions,'confirm_phrase':'Đồng ý gửi duyệt'}
    if name=='task_status':
        task=await db.scalar(select(AssistantTask).where(AssistantTask.id==uuid.UUID(args['task_id']),AssistantTask.user_id==user.id))
        if not task:raise HTTPException(404,'Không tìm thấy tác vụ của bạn')
        return {'task_id':str(task.id),'status':task.status,'result':task.result,'error':task.error}
    if name=='open_assignment':
        from src.api.v1.quiz_assignments import assigned
        aid=uuid.UUID(args['assignment_id']);await assigned(db,user,aid)
        return {'navigation':{'tab':'assignments','assignmentId':str(aid)},'message':'Mở bài; người học tự bắt đầu và làm bài'}
    if name=='get_recommendations':
        from src.api.v1.recommendation import recommendation_path
        return await recommendation_path(user=user,db=db)
    if name=='search_external_sources':
        import httpx, re
        from urllib.parse import quote
        query=str(args.get('query','')).strip()[:200]
        if not query:raise HTTPException(422,'Cần từ khóa tìm kiếm nguồn bên ngoài')
        limit=max(1,min(int(args.get('limit',4) or 4),6))
        items=[]
        headers={'User-Agent':'AdaptiveHistoryEdu/1.0'}
        async with httpx.AsyncClient(timeout=15,follow_redirects=True) as client:
            for lang in ('vi','en'):
                if len(items)>=limit:break
                try:
                    r=await client.get(f'https://{lang}.wikipedia.org/w/api.php',params={'action':'query','list':'search','srsearch':query,'format':'json','srlimit':limit},headers=headers)
                    if r.status_code!=200:continue
                    hits=r.json().get('query',{}).get('search',[])
                    if not hits:continue
                    titles=[h['title'] for h in hits[:limit-len(items)]]
                    er=await client.get(f'https://{lang}.wikipedia.org/w/api.php',params={'action':'query','prop':'extracts|info','inprop':'url','exintro':1,'explaintext':1,'exchars':900,'titles':'|'.join(titles),'format':'json'},headers=headers)
                    pages=er.json().get('query',{}).get('pages',{}) if er.status_code==200 else {}
                    by_title={p.get('title'):p for p in pages.values() if isinstance(p,dict)}
                    for h in hits[:limit-len(items)]:
                        t=h['title'];p=by_title.get(t,{})
                        snippet=re.sub(r'<[^>]+>','',str(h.get('snippet',''))).strip()
                        extract=str(p.get('extract','') or snippet).strip()[:1200]
                        url=str(p.get('fullurl') or f'https://{lang}.wikipedia.org/wiki/{quote(t.replace(" ","_"))}')
                        items.append({'title':t,'url':url,'source':f'Wikipedia ({lang.upper()})','excerpt':extract})
                except Exception:
                    continue
        if not items:
            return {'external_sources':[],'message':'Không tìm thấy nguồn tham khảo phù hợp trên Wikipedia; có thể đổi từ khóa ngắn hơn.'}
        return {'external_sources':items,'message':f'Đã tìm thấy {len(items)} nguồn tham khảo bên ngoài kèm ref link.'}
    if name=='export_document':
        import re
        title=str(args.get('title','')).strip()[:200] or 'Tai_lieu_Lich_su'
        content=str(args.get('content','')).strip()[:40000]
        fmt=str(args.get('format','docx') or 'docx').strip().lower()
        if fmt not in ('docx','md','txt'):fmt='docx'
        if not content:raise HTTPException(422,'Nội dung tài liệu không được trống')
        raw_refs=args.get('references') or []
        refs=[]
        for ref in raw_refs[:20]:
            if isinstance(ref,dict) and str(ref.get('url','')).startswith(('http://','https://')):
                refs.append({'title':str(ref.get('title') or ref.get('url')).strip()[:200],'url':str(ref['url']).strip()[:500]})
        slug=re.sub(r'[^a-zA-Z0-9_-]+','_',normalized(title)).strip('_')[:60] or 'tai_lieu_lich_su'
        filename=f'{slug}.{fmt}'
        payload={'title':title,'content':content,'format':fmt,'filename':filename,'references':refs}
        task=await db.scalar(select(AssistantTask).where(AssistantTask.session_id==s.id,AssistantTask.request_id==call_id))
        if not task:
            task=AssistantTask(session_id=s.id,user_id=user.id,request_id=call_id,kind='EXPORT',status='COMPLETED',payload=payload,result={'title':title,'filename':filename,'format':fmt,'references':refs})
            db.add(task);await db.flush()
            task.result={**task.result,'download_url':f'/api/v1/assistant/exports/{task.id}'}
        audit(db,user,'ASSISTANT_EXPORT_DOCUMENT',task.id)
        return {'status':'COMPLETED','task_id':str(task.id),'export':{'task_id':str(task.id),'title':title,'filename':filename,'format':fmt,'download_url':f'/api/v1/assistant/exports/{task.id}','references':refs},'summary':f'Đã tạo tài liệu “{title}” ({filename}). Bấm nút tải xuống để lưu về máy.'}
    if name=='prepare_note':
        title=str(args['title']).strip();content=str(args['content']).strip()
        if not 1<=len(title)<=200 or not 1<=len(content)<=10000:raise HTTPException(422,'Ghi chú quá dài hoặc trống')
        task=AssistantTask(session_id=s.id,user_id=user.id,request_id=call_id,kind='NOTE',status='AWAITING_CONFIRMATION',payload={'title':title,'content':content},result={'summary':title+' — '+content})
        if s.pending_id:
            old=await db.get(AssistantTask,s.pending_id)
            if old and old.status=='AWAITING_CONFIRMATION':old.status='CANCELLED'
        db.add(task);await db.flush();s.pending_id=task.id;s.confirmation=None
        return {'task_id':str(task.id),'status':task.status,'summary':title+' — '+content,'confirm_phrase':'Đồng ý lưu'}
    raise HTTPException(422,'Không hỗ trợ công cụ')

async def confirm(db,user,s,utterance):
    if not native_tool_role(user,s.workspace):return None
    """Only trusted user text / provider input transcription enters here, never model tool args."""
    word=normalized(utterance)
    if word in {'dong y giao bai','xac nhan giao bai'}:word='dong y giao'
    if word not in {'dong y giao','dong y luu','dong y gui duyet','huy','khong giao','khong luu'}:return None
    task=await db.scalar(select(AssistantTask).where(AssistantTask.id==s.pending_id,AssistantTask.user_id==user.id).with_for_update()) if s.pending_id else None
    if not task:raise HTTPException(409,'Không có bản xem trước đang chờ xác nhận')
    if task.status in ('COMPLETED','WAITING_REVIEW'):return {**task.result,'task_id':str(task.id),'kind':task.kind}
    if word in {'huy','khong giao','khong luu'}:task.status='CANCELLED';s.confirmation=None;return {'task_id':str(task.id),'kind':task.kind,'status':'CANCELLED','message':'Đã hủy thao tác; không ghi bài/ghi chú'}
    expected={'ASSIGN':'dong y giao','NOTE':'dong y luu','REVIEW':'dong y gui duyet'}[task.kind]
    if task.status!='AWAITING_CONFIRMATION' or word!=expected:raise HTTPException(409,'Không có thao tác phù hợp đang chờ')
    if task.created_at+timedelta(minutes=5)<now():task.status='EXPIRED';return {'task_id':str(task.id),'kind':task.kind,'status':'EXPIRED','message':'Bản xem trước hết hạn; cần chuẩn bị lại'}
    if not s.confirmation or s.confirmation.get('task_id')!=str(task.id):raise HTTPException(409,'Cần đọc bản xem trước trước khi xác nhận')
    if task.kind=='ASSIGN':
        await policy(db,user,s,'/teacher/quiz-assignments','POST')
        if user.role!='TEACHER' or s.workspace!='SUBJECT_TEACHER':raise HTTPException(403,'Chỉ giáo viên được phân công dạy lớp này mới có thể giao bài')
        from src.services.quiz_assignments import snapshot_questions,create_assignment
        from src.api.v1.quiz_assignments import QuizAssignmentInput
        p=QuizAssignmentInput.model_validate(task.payload);room=await owned_class(db,user,p.classroom_id,lock=True)
        questions=await snapshot_questions(db,p.question_ids,user.id)
        members=sorted(str(x) for x in (await db.scalars(select(ClassroomStudent.student_id).where(ClassroomStudent.classroom_id==room.id,ClassroomStudent.is_active.is_(True)))).all())
        facts={'questions':questions,'members':members,'class':str(room.id),'school_year':room.school_year}
        if digest(facts)!=task.result['fingerprint']:
            task.status='STALE';s.confirmation=None;return {'task_id':str(task.id),'kind':task.kind,'status':'STALE','message':'Đề hoặc danh sách lớp đã thay đổi; cần chuẩn bị và xác nhận lại'}
        actor=await authorize_feature(db,user.user if isinstance(user,FeatureActor) else user,s.workspace,'assignments',('SUBJECT_TEACHER','ADMIN'))
        result=await create_assignment(db,actor,p.model_copy(update={'request_id':task.id}),commit=False)
        result['navigation']={'tab':'assignments','assignmentId':str(result['assignment_id']),'classroomId':str(p.classroom_id)}
        audit(db,user,'ASSISTANT_ASSIGN',result['assignment_id'])
    elif task.kind=='REVIEW':
        await policy(db,user,s,'/teacher/documents','POST')
        if user.role!='TEACHER':raise HTTPException(403,'Chỉ giáo viên gửi duyệt')
        d=await owned_draft(db,user,task.payload['draft_id'])
        if digest(d.questions)!=task.payload['fingerprint']:
            task.status='STALE';s.confirmation=None;return {'status':'STALE','message':'Bản nháp đã thay đổi; cần rà soát và xác nhận lại'}
        result=await submit_reviewed_draft(db,user,d)
    else:
        await policy(db,user,s,'/student/notes','POST');await assessment_guard(db,user)
        note=StudentNotebookNote(student_id=user.id,title=task.payload['title'],note_content=task.payload['content']);db.add(note);await db.flush();result={'note_id':str(note.id),'message':'Đã lưu ghi chú vào sổ tay'};audit(db,user,'ASSISTANT_NOTE',note.id)
    task.status='WAITING_REVIEW' if task.kind=='REVIEW' else 'COMPLETED';task.result={**result,'status':task.status};task.updated_at=now();s.confirmation=None
    return {**task.result,'task_id':str(task.id),'kind':task.kind}

async def arm_confirmation(db,s,task_id):
    if task_id and str(s.pending_id)==str(task_id):s.confirmation={'task_id':str(task_id),'presented_at':now().isoformat()}

async def submit_reviewed_draft(db,user,d):
    from src.services.document_studio import DraftQuestion,validate_sources,DIFFICULTY
    from src.api.v1.document_studio import owned_documents
    if d.saved_question_ids:return {'draft_id':str(d.id),'question_ids':d.saved_question_ids,'status':'WAITING_REVIEW'}
    docs=await owned_documents(db,user,[uuid.UUID(x) for x in d.document_ids]);questions=[DraftQuestion.model_validate(x) for x in d.questions];validate_sources(questions,docs);by_id={str(x.id):x for x in docs};ids=[]
    for item in questions:
        doc=by_id[str(item.document_id)]
        q=Question(usage_scope='CLASS_PRIVATE',topic_id=doc.topic_id,content=item.content,difficulty_level=DIFFICULTY[item.cognitive_level],explanation=item.explanation,source_reference=f'document:{doc.id}#chunk={item.chunk_id}',irt_parameter_status='ASSUMED',created_by=user.id,review_status='TEACHER_APPROVED',is_active=False)
        db.add(q);await db.flush();ids.append(str(q.id))
        for i,opt in enumerate(item.options):db.add(QuestionOption(question_id=q.id,option_key='ABCD'[i],content=opt,is_correct=i==item.correct_index,order_index=i+1))
        db.add(QuestionProvenance(question_id=q.id,document_id=doc.id,owner_id=user.id,grade=doc.grade,textbook=doc.textbook,cognitive_level=item.cognitive_level,source_quote=item.source_quote,chunk_id=item.chunk_id))
    d.saved_question_ids=ids;audit(db,user,'ASSISTANT_SUBMIT_DRAFT',d.id)
    return {'draft_id':str(d.id),'question_ids':ids,'status':'WAITING_REVIEW','message':'Chờ admin duyệt nguồn/câu; chưa giao cho lớp'}


def render_export_bytes(payload: dict) -> tuple[bytes, str, str]:
    from io import BytesIO
    title = str(payload.get('title') or 'Tài liệu Lịch sử')
    content = str(payload.get('content') or '')
    fmt = str(payload.get('format') or 'docx').lower()
    filename = str(payload.get('filename') or f'tai_lieu.{fmt}')
    refs = payload.get('references') or []

    if fmt in ('md', 'txt'):
        lines = [f'# {title}' if fmt == 'md' else title, '', content]
        if refs:
            lines += ['', '## Tài liệu tham khảo (Ref links)' if fmt == 'md' else 'TÀI LIỆU THAM KHẢO (REF LINKS):']
            for i, ref in enumerate(refs, 1):
                t = ref.get('title') or ref.get('url', '')
                u = ref.get('url', '')
                lines.append(f'{i}. [{t}]({u})' if fmt == 'md' else f'{i}. {t} — {u}')
        media = 'text/markdown; charset=utf-8' if fmt == 'md' else 'text/plain; charset=utf-8'
        return '\n'.join(lines).encode('utf-8'), media, filename

    from docx import Document
    from docx.shared import Pt
    doc = Document()
    doc.styles['Normal'].font.name = 'Times New Roman'
    doc.styles['Normal'].font.size = Pt(12)
    doc.add_heading(title, level=0)
    for raw_line in content.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        if line.startswith('### '):
            doc.add_heading(line[4:].strip(), level=3)
        elif line.startswith('## '):
            doc.add_heading(line[3:].strip(), level=2)
        elif line.startswith('# '):
            doc.add_heading(line[2:].strip(), level=1)
        elif line.startswith(('- ', '* ', '• ')):
            doc.add_paragraph(line[2:].strip(), style='List Bullet')
        else:
            doc.add_paragraph(line)
    if refs:
        doc.add_heading('Tài liệu tham khảo (Ref links)', level=1)
        for i, ref in enumerate(refs, 1):
            t = ref.get('title') or ref.get('url', '')
            u = ref.get('url', '')
            doc.add_paragraph(f'{i}. {t} — {u}')
    out = BytesIO()
    doc.save(out)
    return out.getvalue(), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', filename
