import json,uuid
from datetime import datetime,timezone
from fastapi import APIRouter,Depends,HTTPException
from pydantic import BaseModel,Field,ConfigDict,HttpUrl
from sqlalchemy import select,text
from src.core.database import get_db
from src.core.security import require_role
from src.models.workflows import TeachingDocument
from src.models.entities import StudentNotebookNote,User,Classroom,ClassroomStudent
from src.api.v1.learning_library import published
from src.services.library_workspace import rows,configuration,manifest,progress,version,learner_activities
from src.services.school import owned_class,teaching_class_ids
from src.api.v1.document_studio import reserve_generation
from src.core.config import settings
import httpx

router=APIRouter(tags=['Learning workspace'])
student=require_role('STUDENT');teacher=require_role(['TEACHER','ADMIN'])
class Input(BaseModel):
    model_config=ConfigDict(extra='forbid')
class JourneySections(Input):
    context:str=Field(default='',max_length=4000)
    development:str=Field(default='',max_length=4000)
    outcome:str=Field(default='',max_length=4000)
    timeline_relevant:bool=True
class Metadata(Input):
    stage:str=Field(default='',max_length=120)
    kind:str=Field(default='',max_length=60)
    levels:list[str]=Field(default_factory=list,max_length=4)
    organization:str=Field(default='',max_length=200)
    review_organization:str=Field(default='',max_length=200)
    cover_url:HttpUrl|None=None
    featured:bool=False
    journey_sections:JourneySections=Field(default_factory=JourneySections)
class RelatedSource(Input):
    title:str=Field(min_length=1,max_length=200,pattern=r'.*\S.*')
    quote:str=Field(min_length=1,max_length=5000,pattern=r'[\s\S]*\S[\s\S]*')
    source_url:HttpUrl
    relation:str=Field(min_length=1,max_length=1000,pattern=r'[\s\S]*\S[\s\S]*')
class Activity(Input):
    id:str=Field(min_length=1,max_length=60,pattern=r'^[a-zA-Z0-9_-]+$')
    kind:str=Field(pattern='^(essay|flashcard|timeline|cat)$')
    title:str=Field(min_length=1,max_length=200)
    required:bool=False
    page:int=Field(ge=1)
    quote:str=Field(default='',max_length=5000)
    prompt:str=Field(default='',max_length=6000)
    outline:str=Field(default='',max_length=6000)
    back:str=Field(default='',max_length=6000)
    rubric:list[dict]=Field(default_factory=list,max_length=10)
    events:list[dict]=Field(default_factory=list,max_length=30)
    exercise_type:str=Field(default='general',pattern='^(general|cause_effect|source_analysis|comparison|argument|historian)$')
    related_source:RelatedSource|None=None
class Edit(Input):
    revision:int=Field(ge=1)
    metadata:Metadata
    activities:list[Activity]=Field(default_factory=list,max_length=50)

async def owned_doc(db,user,document_id):
    doc=await db.get(TeachingDocument,document_id)
    if not doc or (user.role!='ADMIN' and doc.owner_id!=user.id):raise HTTPException(404,'Không tìm thấy tài liệu của bạn')
    return doc

@router.get('/teacher/library/{document_id}/design')
async def design(document_id:uuid.UUID,user=Depends(teacher),db=Depends(get_db)):
    doc=await owned_doc(db,user,document_id);cfg=await configuration(db,doc)
    return {**cfg,'pages':await manifest(db,doc),'status':doc.status}

@router.put('/teacher/library/{document_id}/design')
async def save_design(document_id:uuid.UUID,payload:Edit,user=Depends(teacher),db=Depends(get_db)):
    doc=await db.scalar(select(TeachingDocument).where(TeachingDocument.id==document_id).with_for_update())
    if not doc or (user.role!='ADMIN' and doc.owner_id!=user.id):raise HTTPException(404,'Không tìm thấy tài liệu')
    if doc.status not in ('PRIVATE','REJECTED'):raise HTTPException(409,'Nguồn đang duyệt hoặc đã xuất bản. Thu hồi nguồn trước khi sửa nội dung hoạt động.')
    cfg=await configuration(db,doc)
    if cfg['version']!=payload.revision:raise HTTPException(409,'Thiết kế đã thay đổi; tải lại trước khi lưu')
    if payload.metadata.featured!=cfg['metadata'].get('featured',False) and user.role!='ADMIN':raise HTTPException(403,'Chỉ quản trị viên chọn học liệu tiêu biểu')
    pages=await manifest(db,doc)
    # Manifest may commit its cache; reacquire the publication lock before writing.
    await db.refresh(doc,with_for_update=True)
    cfg=await configuration(db,doc)
    if doc.status not in ('PRIVATE','REJECTED') or cfg['version']!=payload.revision:raise HTTPException(409,'Nguồn hoặc phiên bản đã thay đổi')
    acts=[a.model_dump(mode='json') for a in payload.activities]
    if len({a['id'] for a in acts})!=len(acts):raise HTTPException(422,'ID hoạt động bị trùng')
    if sum(a['kind']=='cat' for a in acts)>1:raise HTTPException(422,'Mỗi tài liệu chỉ có một hoạt động CAT')
    for a in acts:
        if a['page']>len(pages):raise HTTPException(422,'Trang nguồn không tồn tại')
        if a['quote'] and a['quote'] not in pages[a['page']-1]['text']:raise HTTPException(422,'Trích dẫn phải khớp trang nguồn')
        if a['kind']=='essay':
            if not a['prompt'].strip() or not a['quote'] or not a['rubric']:raise HTTPException(422,'Tự luận cần đề bài, nguồn trích và rubric')
            if any(not isinstance(r.get('label'),str) or not r['label'].strip() or type(r.get('max_score')) not in (float,int) or not 0<r['max_score']<=100 for r in a['rubric']):raise HTTPException(422,'Tiêu chí và điểm tối đa không hợp lệ')
            if sum(r['max_score'] for r in a['rubric'])>100:raise HTTPException(422,'Tổng điểm rubric tối đa 100')
            if a['exercise_type']=='comparison' and not a['related_source']:raise HTTPException(422,'So sánh Việt Nam–thế giới cần mối liên hệ và nguồn đã biên tập')
            if a['related_source'] and a['exercise_type'] not in ('comparison','historian'):raise HTTPException(422,'Nguồn đối chiếu chỉ dùng cho bài so sánh hoặc Làm nhà sử học')
        elif a['exercise_type']!='general' or a['related_source']:raise HTTPException(422,'Loại bài lập luận chỉ áp dụng cho tự luận')
        if a['kind']=='flashcard' and (not a['prompt'].strip() or not a['back'].strip()):raise HTTPException(422,'Thẻ cần mặt trước và mặt sau')
        if a['kind']=='timeline':
            events=a['events']
            if len(events)<2 or any(not isinstance(e.get('id'),str) or not isinstance(e.get('label'),str) or not e['label'].strip() for e in events) or len({e['id'] for e in events})!=len(events):raise HTTPException(422,'Niên biểu cần các sự kiện có ID riêng và nội dung')
            a['correct_order']=[e['id'] for e in events]
    await db.execute(text('INSERT INTO library_metadata(document_id,version,metadata,activities) VALUES(:id,:v,CAST(:meta AS jsonb),CAST(:acts AS jsonb)) ON CONFLICT(document_id) DO UPDATE SET version=:v,metadata=EXCLUDED.metadata,activities=EXCLUDED.activities'),{'id':doc.id,'v':cfg['version']+1,'meta':json.dumps(payload.metadata.model_dump(mode='json')),'acts':json.dumps(acts)})
    await db.commit();return {'revision':cfg['version']+1}

@router.get('/library/resources')
async def resources(grade:int=12,textbook:str='',q:str='',stage:str='',kind:str='',level:str='',state:str='',sort:str='title',page:int=1,user=Depends(student),db=Depends(get_db)):
    if grade not in range(6,13) or page<1 or len(q)>200 or len(textbook)>120:raise HTTPException(422,'Bộ lọc không hợp lệ')
    query=select(TeachingDocument).where(TeachingDocument.status=='PUBLISHED',TeachingDocument.source_url.is_not(None),TeachingDocument.usage_rights.is_not(None),TeachingDocument.grade==grade)
    if textbook:query=query.where(TeachingDocument.textbook==textbook)
    docs=(await db.execute(query.order_by(TeachingDocument.created_at.desc(),TeachingDocument.id))).scalars().all()
    items=[];facets={'stages':set(),'kinds':set(),'levels':set()}
    for doc in docs:
        cfg=await configuration(db,doc);meta=cfg['metadata']
        for key,field in [('stages','stage'),('kinds','kind')]:
            if meta.get(field):facets[key].add(meta[field])
        facets['levels'].update(meta.get('levels',[]))
        if q.casefold() not in doc.title.casefold() or (stage and meta.get('stage')!=stage) or (kind and meta.get('kind')!=kind) or (level and level not in meta.get('levels',[])):continue
        pages=await manifest(db,doc);p=await progress(db,user,doc,cfg,pages)
        if state and p['state']!=state:continue
        items.append({'id':str(doc.id),'title':doc.title,'filename':doc.filename,'grade':doc.grade,'textbook':doc.textbook,'metadata':meta,'progress':p,'created_at':doc.created_at})
    if sort=='title':items.sort(key=lambda d:(d['title'].casefold(),d['id']))
    elif sort=='continue':items.sort(key=lambda d:(d['progress']['state']!='IN_PROGRESS',d['title']))
    elif sort!='newest':raise HTTPException(422,'Thứ tự sắp xếp không hợp lệ')
    return {'items':items[(page-1)*12:page*12],'total':len(items),'page':page,'page_size':12,'facets':{k:sorted(v) for k,v in facets.items()},'featured':[i for i in items if i['metadata'].get('featured')][:4]}

@router.get('/library/{document_id}/workspace')
async def workspace(document_id:uuid.UUID,user=Depends(student),db=Depends(get_db)):
    doc=await published(db,document_id);cfg=await configuration(db,doc);pages=await manifest(db,doc)
    attempts=await rows(db,'SELECT id,activity_id,body,result,status,revision FROM library_attempts WHERE student_id=:s AND document_id=:d AND version=:v',s=user.id,d=doc.id,v=version(doc,cfg))
    attempts=[{**dict(a),'body':{k:v for k,v in a['body'].items() if k!='activity_snapshot'}} for a in attempts]
    marks=await rows(db,'SELECT m.*,n.note_content FROM library_marks m LEFT JOIN student_notebook_notes n ON n.id=m.note_id WHERE m.student_id=:s AND m.document_id=:d AND m.source_sha=:sha ORDER BY m.created_at DESC',s=user.id,d=doc.id,sha=doc.sha256)
    return {'document':{'id':str(doc.id),'title':doc.title,'filename':doc.filename,'text':doc.text,'sha256':doc.sha256,'grade':doc.grade,'textbook':doc.textbook,'topic_id':str(doc.topic_id) if doc.topic_id else None,'source_url':doc.source_url},'pages':pages,'page_kind':'SOURCE_PDF' if doc.filename.lower().endswith('.pdf') else 'READER','version':version(doc,cfg),'metadata':cfg['metadata'],'activities':learner_activities(cfg['activities']),'progress':await progress(db,user,doc,cfg,pages),'attempts':attempts,'marks':marks}

class Reading(Input):
    version:str
    page:int=Field(ge=1)
    event:str=Field(pattern='^(start|complete)$')
@router.post('/library/{document_id}/reading')
async def reading(document_id:uuid.UUID,payload:Reading,user=Depends(student),db=Depends(get_db)):
    doc=await published(db,document_id);cfg=await configuration(db,doc);pages=await manifest(db,doc);v=version(doc,cfg)
    if payload.version!=v:raise HTTPException(409,'Tài liệu đã đổi phiên bản')
    if payload.page>len(pages):raise HTTPException(422,'Trang không tồn tại')
    await db.execute(text('INSERT INTO library_progress(student_id,document_id,version) VALUES(:s,:d,:v) ON CONFLICT DO NOTHING'),{'s':user.id,'d':doc.id,'v':v})
    row=(await rows(db,'SELECT * FROM library_progress WHERE student_id=:s AND document_id=:d AND version=:v FOR UPDATE',s=user.id,d=doc.id,v=v))[0]
    started=dict(row['page_started']);read=list(row['read_pages']);key=str(payload.page);now=datetime.now(timezone.utc).timestamp()
    if payload.event=='start':started[key]=now
    elif key in started and 5<=now-started[key]<=60 and payload.page not in read:read.append(payload.page)
    await db.execute(text('UPDATE library_progress SET read_pages=CAST(:read AS jsonb),page_started=CAST(:started AS jsonb),last_page=:page,updated_at=now() WHERE student_id=:s AND document_id=:d AND version=:v'),{'read':json.dumps(read),'started':json.dumps(started),'page':payload.page,'s':user.id,'d':doc.id,'v':v})
    await db.commit();return await progress(db,user,doc,cfg,pages)

class Mark(Input):
    id:uuid.UUID
    source_sha:str
    page:int=Field(ge=1)
    quote:str=Field(default='',max_length=5000)
    note:str=Field(default='',max_length=5000)
@router.post('/library/{document_id}/marks')
async def mark(document_id:uuid.UUID,payload:Mark,user=Depends(student),db=Depends(get_db)):
    doc=await published(db,document_id);pages=await manifest(db,doc)
    if payload.source_sha!=doc.sha256:raise HTTPException(409,'Nguồn đã thay đổi')
    if payload.page>len(pages) or (payload.quote and payload.quote not in pages[payload.page-1]['text']):raise HTTPException(422,'Trích dẫn không khớp trang nguồn')
    if not payload.quote.strip() and not payload.note.strip():raise HTTPException(422,'Nhập ghi chú hoặc chọn đoạn nguồn')
    await db.execute(text('SELECT pg_advisory_xact_lock(hashtextextended(:key,0))'),{'key':str(payload.id)})
    existing=await rows(db,'SELECT student_id,document_id,source_sha,page,quote FROM library_marks WHERE id=:id',id=payload.id)
    if existing:
        if existing[0]['student_id']!=user.id or existing[0]['document_id']!=doc.id or existing[0]['source_sha']!=payload.source_sha or existing[0]['page']!=payload.page or existing[0]['quote']!=payload.quote:raise HTTPException(409,'Mã ghi chú không hợp lệ')
        return {'id':payload.id}
    note=StudentNotebookNote(student_id=user.id,topic_id=doc.topic_id,title=doc.title+' · Trang '+str(payload.page),note_content=payload.quote+('\n\n'+payload.note if payload.note else ''))
    db.add(note);await db.flush()
    await db.execute(text('INSERT INTO library_marks(id,student_id,document_id,source_sha,page,quote,note_id) VALUES(:id,:s,:d,:sha,:p,:q,:n)'),{'id':payload.id,'s':user.id,'d':doc.id,'sha':doc.sha256,'p':payload.page,'q':payload.quote,'n':note.id})
    await db.commit();return {'id':payload.id,'note_id':note.id}

class AttemptInput(Input):
    version:str
    revision:int=Field(ge=0)
    answer:str=Field(default='',max_length=30000)
    evidence_refs:list[str]=Field(default_factory=list,max_length=2)
    order:list[str]=Field(default_factory=list,max_length=30)
    submit:bool=False
    classroom_id:uuid.UUID|None=None
@router.put('/library/{document_id}/activities/{activity_id}/attempt')
async def attempt(document_id:uuid.UUID,activity_id:str,payload:AttemptInput,user=Depends(student),db=Depends(get_db)):
    doc=await published(db,document_id);cfg=await configuration(db,doc);v=version(doc,cfg)
    if payload.version!=v:raise HTTPException(409,'Hoạt động đã thay đổi')
    activity=next((a for a in cfg['activities'] if a['id']==activity_id),None)
    if not activity or activity['kind']=='cat':raise HTTPException(404,'Hoạt động không tồn tại hoặc phải làm qua CAT')
    await db.execute(text('SELECT pg_advisory_xact_lock(hashtextextended(:key,0))'),{'key':str(user.id)+str(doc.id)+activity_id})
    existing=await rows(db,'SELECT * FROM library_attempts WHERE student_id=:s AND document_id=:d AND version=:v AND activity_id=:a',s=user.id,d=doc.id,v=v,a=activity_id)
    old=existing[0] if existing else None
    if (old and (old['revision']!=payload.revision or old['status']!='DRAFT')) or (not old and payload.revision!=0):raise HTTPException(409,'Bài đã nộp hoặc được sửa ở phiên khác; tải lại kết quả')
    if payload.classroom_id:
        member=await db.scalar(select(ClassroomStudent).where(ClassroomStudent.classroom_id==payload.classroom_id,ClassroomStudent.student_id==user.id,ClassroomStudent.is_active.is_(True)))
        if not member:raise HTTPException(403,'Bạn không thuộc lớp đã chọn')
        room=await db.get(Classroom,payload.classroom_id)
        if room.grade!=doc.grade or room.textbook!=doc.textbook:raise HTTPException(422,'Chọn lớp cùng khối và bộ sách')
    if payload.submit and activity['kind']=='essay' and not payload.answer.strip():raise HTTPException(422,'Nhập bài làm trước khi nộp')
    if activity['kind']=='essay':
        allowed_quotes={activity['quote']}
        if activity.get('related_source'):allowed_quotes.add(activity['related_source']['quote'])
        if len(set(payload.evidence_refs))!=len(payload.evidence_refs) or any(ref not in allowed_quotes for ref in payload.evidence_refs):raise HTTPException(422,'Dẫn chứng phải thuộc nguồn đã được duyệt')
        if payload.submit and activity.get('exercise_type')=='historian' and not payload.evidence_refs:raise HTTPException(422,'Kết luận cần ít nhất một dẫn chứng từ nguồn đã duyệt')
    elif payload.evidence_refs:raise HTTPException(422,'Hoạt động này không nhận dẫn chứng tự luận')
    result=None
    if payload.submit and activity['kind']=='timeline':
        correct=activity['correct_order']
        if sorted(payload.order)!=sorted(correct):raise HTTPException(422,'Cần sắp xếp đủ các sự kiện')
        result={'correct':payload.order==correct,'correct_order':correct,'score':100 if payload.order==correct else 0}
    body=payload.model_dump(mode='json');body['activity_snapshot']=activity
    aid=old['id'] if old else uuid.uuid4();status='SUBMITTED' if payload.submit else 'DRAFT'
    await db.execute(text('INSERT INTO library_attempts(id,student_id,document_id,version,activity_id,classroom_id,body,result,status,revision) VALUES(:id,:s,:d,:v,:a,:c,CAST(:b AS jsonb),CAST(:r AS jsonb),:status,:revision) ON CONFLICT(student_id,document_id,version,activity_id) DO UPDATE SET body=EXCLUDED.body,result=EXCLUDED.result,status=EXCLUDED.status,revision=EXCLUDED.revision,classroom_id=EXCLUDED.classroom_id,updated_at=now()'),{'id':aid,'s':user.id,'d':doc.id,'v':v,'a':activity_id,'c':payload.classroom_id,'b':json.dumps(body),'r':json.dumps(result),'status':status,'revision':payload.revision+1})
    if payload.submit and activity['kind']=='essay' and payload.classroom_id:
        from src.services.notifications import notify,class_teachers
        await notify(db,await class_teachers(db,payload.classroom_id),event_key=f'library-submitted:{aid}',
            kind='ESSAY_SUBMITTED',title='Có bài tự luận đã nộp',body=f'{user.full_name} · {doc.title}',
            entity_type='library_attempt',entity_id=aid,workspace='SUBJECT_TEACHER')
    await db.commit();return {'id':aid,'status':status,'revision':payload.revision+1,'result':result}

class Ask(Input):
    page:int=Field(ge=1)
    message:str=Field(min_length=1,max_length=3000)

@router.get('/library/{document_id}/cat-evidence/{question_id}')
async def cat_evidence(document_id:uuid.UUID,question_id:uuid.UUID,session_id:uuid.UUID,user=Depends(student),db=Depends(get_db)):
    from src.models.assessment import CATSession,UserInteraction
    from src.models.workflows import QuestionProvenance
    doc=await published(db,document_id)
    session=await db.get(CATSession,session_id)
    if not session or session.student_id!=user.id or session.document_id!=doc.id:raise HTTPException(404,'Không tìm thấy phiên của bạn')
    interaction=await db.scalar(select(UserInteraction).where(UserInteraction.session_id==session.id,UserInteraction.question_id==question_id))
    if not interaction:raise HTTPException(409,'Nộp đáp án trước khi xem dẫn chứng')
    provenance=await db.get(QuestionProvenance,question_id);quote=provenance.source_quote if provenance and provenance.document_id==doc.id else ''
    pages=await manifest(db,doc);page=next((p['number'] for p in pages if quote and quote in p['text']),None)
    return {'correct':interaction.is_correct,'correct_option_id':interaction.question_snapshot['correct_option_id'],'explanation':interaction.question_snapshot.get('explanation'),'quote':quote,'page':page}
async def ai_request(user,payload):
    await reserve_generation(user)
    if not settings.STUDIO_INTERNAL_TOKEN:raise HTTPException(503,'Chưa cấu hình trợ lý học liệu')
    try:
        async with httpx.AsyncClient(timeout=90) as client:
            r=await client.post(settings.AI_ENGINE_URL+'/documents/learning-assistant',headers={'X-Studio-Token':settings.STUDIO_INTERNAL_TOKEN},json=payload)
        if r.status_code in (429,503):raise HTTPException(r.status_code,'Trợ lý chưa sẵn sàng hoặc hết hạn mức. Bài làm đã lưu không bị mất.')
        r.raise_for_status();return r.json()
    except httpx.HTTPError as exc:raise HTTPException(502,'Không nhận được phản hồi trợ lý. Hãy thử lại.') from exc
@router.post('/library/{document_id}/assistant')
async def assistant(document_id:uuid.UUID,payload:Ask,user=Depends(student),db=Depends(get_db)):
    doc=await published(db,document_id);pages=await manifest(db,doc)
    if payload.page>len(pages):raise HTTPException(422,'Trang không tồn tại')
    active=await rows(db,"SELECT id FROM cat_sessions WHERE student_id=:s AND document_id=:d AND status='IN_PROGRESS' LIMIT 1",s=user.id,d=doc.id)
    if active:raise HTTPException(409,'Không dùng trợ lý trong phiên CAT đang làm')
    source=pages[payload.page-1]['text']
    if not source.strip():raise HTTPException(422,'Trang này chưa có lớp văn bản để đối chiếu')
    result=await ai_request(user,{'mode':'chat','source':source[:18000],'message':payload.message,'rubric':[],'answer':''})
    await db.refresh(doc)
    if doc.status!='PUBLISHED':raise HTTPException(404,'Nguồn đã được thu hồi')
    return {**result,'page':payload.page,'experimental':True}
@router.post('/library/attempts/{attempt_id}/assess')
async def assess(attempt_id:uuid.UUID,user=Depends(student),db=Depends(get_db)):
    found=await rows(db,'SELECT * FROM library_attempts WHERE id=:id AND student_id=:s',id=attempt_id,s=user.id)
    if not found:raise HTTPException(404,'Không tìm thấy bài làm')
    item=found[0];activity=item['body']['activity_snapshot'];await published(db,item['document_id'])
    if item['status']!='SUBMITTED' or activity['kind']!='essay':raise HTTPException(409,'Chỉ nhận xét bài tự luận đã nộp và chưa chấm chính thức')
    related=activity.get('related_source')
    source=activity['quote']+(('\nNguồn đối chiếu: '+related['title']+'\n'+related['quote']+'\nMối liên hệ đã biên tập: '+related['relation']) if related else '')
    answer=item['body']['answer']+'\nDẫn chứng đã chọn: '+'; '.join(item['body'].get('evidence_refs',[]))
    result=await ai_request(user,{'mode':'essay','source':source,'message':activity['prompt'],'rubric':activity['rubric'],'answer':answer})
    doc=await db.get(TeachingDocument,item['document_id']);await db.refresh(doc)
    if doc.status!='PUBLISHED':raise HTTPException(404,'Nguồn đã được thu hồi')
    updated=await db.execute(text("UPDATE library_attempts SET result=CAST(:result AS jsonb) WHERE id=:id AND status='SUBMITTED' AND revision=:revision"),{'result':json.dumps({'proposal':result,'official':False}),'id':attempt_id,'revision':item['revision']})
    if updated.rowcount!=1:raise HTTPException(409,'Giáo viên đã duyệt điểm; tải lại kết quả')
    await db.commit();return {'proposal':result,'official':False}

@router.get('/teacher/library/submissions')
async def submissions(user=Depends(teacher),db=Depends(get_db)):
    classes=(await db.execute(teaching_class_ids(user.id))).scalars().all() if user.role!='ADMIN' else (await db.execute(select(Classroom.id))).scalars().all()
    if not classes:return []
    records=await rows(db,"SELECT a.*,u.full_name,d.title FROM library_attempts a JOIN users u ON u.id=a.student_id JOIN teaching_documents d ON d.id=a.document_id WHERE a.classroom_id=ANY(:classes) AND a.status IN ('SUBMITTED','GRADED') AND a.body->'activity_snapshot'->>'kind'='essay' ORDER BY a.updated_at DESC LIMIT 200",classes=classes)
    return records
class Grade(Input):
    revision:int=Field(ge=0)
    scores:list[float]=Field(min_length=1,max_length=10)
    feedback:str=Field(min_length=1,max_length=6000)
@router.post('/teacher/library/submissions/{attempt_id}/grade')
async def grade(attempt_id:uuid.UUID,payload:Grade,user=Depends(teacher),db=Depends(get_db)):
    found=await rows(db,'SELECT * FROM library_attempts WHERE id=:id FOR UPDATE',id=attempt_id)
    if not found:raise HTTPException(404,'Không tìm thấy bài')
    item=found[0]
    if not item['classroom_id']:raise HTTPException(403,'Bài tự luyện không có lớp nhận chấm')
    if user.role!='ADMIN':await owned_class(db,user,item['classroom_id'])
    if item['revision']!=payload.revision or item['status']!='SUBMITTED':raise HTTPException(409,'Bài đã thay đổi hoặc đã được duyệt')
    rubric=item['body']['activity_snapshot']['rubric']
    import math
    if len(rubric)!=len(payload.scores) or any(not math.isfinite(s) or s<0 or s>r['max_score'] for s,r in zip(payload.scores,rubric)):raise HTTPException(422,'Điểm không khớp giới hạn rubric')
    result={**(item['result'] or {}),'official':True,'scores':payload.scores,'total':sum(payload.scores),'feedback':payload.feedback,'teacher_id':str(user.id)}
    await db.execute(text("UPDATE library_attempts SET result=CAST(:r AS jsonb),status='GRADED',revision=revision+1,updated_at=now() WHERE id=:id"),{'r':json.dumps(result),'id':attempt_id})
    await db.execute(text('INSERT INTO library_grade_audit(attempt_id,teacher_id,result) VALUES(:id,:teacher,CAST(:r AS jsonb))'),{'id':attempt_id,'teacher':user.id,'r':json.dumps(result)})
    from src.services.notifications import notify
    from src.services.notification_events import family_event
    doc=await db.get(TeachingDocument,item['document_id'])
    await notify(db,[item['student_id']],event_key=f'essay-graded:{attempt_id}',kind='ESSAY_GRADED',
        title='Giáo viên đã chấm bài tự luận',body=doc.title,entity_type='library_attempt',entity_id=attempt_id,workspace='STUDENT')
    await family_event(db,item['classroom_id'],[item['student_id']],event_key=f'essay-graded:{attempt_id}',
        title='Giáo viên đã chấm bài tự luận của con',body=doc.title)
    await db.commit();return result
