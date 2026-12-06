from src.services.crud import literal_search
from src.services.workspace_grants import feature_user
"""Student sequential learning endpoints; all operations recheck publication/version."""
import json,time,uuid
from fastapi import APIRouter,Depends,HTTPException
from pydantic import BaseModel,Field,ConfigDict
from sqlalchemy import text
from src.api.v1.library_workspace import student,owned_doc
from src.api.v1.learning_library import published
from src.core.database import get_db
from src.models.question import Question
from src.models.workflows import TeachingDocument,QuestionProvenance
from src.services.publication import available_question
from src.services.library_workspace import configuration,version,rows
from src.services.library_path import ordered,accessible,public_questions,grade,record_watch,snapshots,question_query
router=APIRouter()
class Version(BaseModel):
    model_config=ConfigDict(extra='forbid')
    version:str
class Watch(Version):
    session_id:str
    sequence:int=Field(ge=1)
    position:float=Field(ge=0,le=21600,allow_inf_nan=False)
    rate:float=Field(ge=.25,le=2,allow_inf_nan=False)
    playing:bool
    visible:bool
    ended:bool=False
class Answers(Version):
    answers:dict[str,str]=Field(max_length=40)
async def context(db,user,id,v=None,lock=False):
    doc=await published(db,id,summary=True,lock=lock);cfg=await configuration(db,doc);ver=version(doc,cfg)
    if v is not None and v!=ver:raise HTTPException(409,'Lộ trình đã thay đổi. Hãy tải lại.')
    if lock:await db.execute(text('SELECT pg_advisory_xact_lock(hashtextextended(:key,0))'),{'key':str(user.id)+str(id)})
    saved=await rows(db,'SELECT learning_state FROM library_progress WHERE student_id=:s AND document_id=:d AND version=:v',s=user.id,d=id,v=ver)
    return doc,cfg,ver,dict(saved[0]['learning_state']) if saved else {}
async def save(db,user,id,v,state):
    await db.execute(text("INSERT INTO library_progress(student_id,document_id,version,learning_state) VALUES(:s,:d,:v,CAST(:state AS jsonb)) ON CONFLICT(student_id,document_id,version) DO UPDATE SET learning_state=EXCLUDED.learning_state,updated_at=now()"),{'s':user.id,'d':id,'v':v,'state':json.dumps(state)})
    await db.commit()
@router.get('/teacher/library/{document_id}/path-questions')
async def choices(document_id:uuid.UUID,q:str='',page:int=1,source:str='available',user=Depends(feature_user('documents')),db=Depends(get_db)):
    if page<1 or len(q)>200 or source not in ('available','document','published'):raise HTTPException(422,'Bộ lọc không hợp lệ')
    doc=await owned_doc(db,user,document_id)
    query=question_query(doc,authoring=True)
    if source=='document':query=query.where(QuestionProvenance.document_id==doc.id)
    elif source=='published':query=query.where(TeachingDocument.status=='PUBLISHED',available_question(doc.owner_id))
    found=(await db.scalars(query.where(Question.content.ilike(literal_search(q))).order_by(Question.id).offset((page-1)*20).limit(21))).all()
    return {'items':[{'id':str(x.id),'content':x.content} for x in found[:20]],'more':len(found)>20}
@router.get('/library/{document_id}/path')
async def path(document_id:uuid.UUID,user=Depends(student),db=Depends(get_db)):
    doc,cfg,v,state=await context(db,user,document_id);steps=ordered(cfg);done=set(state.get('completed',[]));open_next=True;items=[]
    for a in steps:
        complete=a['id'] in done
        items.append({'id':a['id'],'title':a['title'],'kind':a['kind'],'complete':complete,'locked':not open_next,'youtube_id':a.get('youtube_id') if open_next else None,'duration_seconds':a.get('duration_seconds',0),'channel':a.get('channel','')})
        if not complete:open_next=False
    history=await rows(db,'SELECT id,activity_id,result FROM library_quiz_attempts WHERE student_id=:s AND document_id=:d AND version=:v AND submitted_at IS NOT NULL ORDER BY submitted_at DESC',s=user.id,d=document_id,v=v) if steps else []
    return {'version':v,'title':doc.title,'path':cfg['metadata'].get('learning_path',{}),'steps':items,'percent':round(100*len(done.intersection(a['id'] for a in steps))/len(steps)) if steps else 0,'history':[dict(r) for r in history]}
@router.post('/library/{document_id}/path/{step_id}/watch-session')
async def session(document_id:uuid.UUID,step_id:str,p:Version,user=Depends(student),db=Depends(get_db)):
    doc,cfg,v,state=await context(db,user,document_id,p.version,True);a=accessible(ordered(cfg),state,step_id)
    if a['kind']!='video':raise HTTPException(422,'Bước này không phải video')
    videos=state.setdefault('videos',{});watch=videos.setdefault(step_id,{})
    resume=0
    for start,end in watch.get('intervals',[]):
        if start>resume+.15:break
        resume=max(resume,end)
    if watch.get('complete'):resume=0
    watch['position']=resume
    sid=str(uuid.uuid4());watch['session']={'id':sid,'sequence':0,'at':time.time(),'position':watch.get('position',0),'playing':False,'visible':True,'rate':1}
    await save(db,user,document_id,v,state);return {'session_id':sid,'position':watch.get('position',0)}
@router.post('/library/{document_id}/path/{step_id}/watch')
async def watch(document_id:uuid.UUID,step_id:str,p:Watch,user=Depends(student),db=Depends(get_db)):
    doc,cfg,v,state=await context(db,user,document_id,p.version,True);a=accessible(ordered(cfg),state,step_id)
    if a['kind']!='video':raise HTTPException(422,'Bước này không phải video')
    if p.position>a['duration_seconds']+2:raise HTTPException(422,'Vị trí video không hợp lệ')
    result=record_watch(state.get('videos',{}).get(step_id,{}),p,time.time(),a['duration_seconds'])
    state.setdefault('videos',{})[step_id]=result
    if result['complete']:state['completed']=list(set(state.get('completed',[]))|{step_id})
    await save(db,user,document_id,v,state);return {'complete':result['complete'],'watched':sum(b-a for a,b in result['intervals'])}
@router.post('/library/{document_id}/path/{step_id}/quiz')
async def start_quiz(document_id:uuid.UUID,step_id:str,p:Version,user=Depends(student),db=Depends(get_db)):
    doc,cfg,v,state=await context(db,user,document_id,p.version,True);a=accessible(ordered(cfg),state,step_id)
    if a['kind']!='quiz':raise HTTPException(422,'Bước này không phải ôn tập')
    await snapshots(db,doc,a['question_ids'])
    active=await rows(db,'SELECT id,snapshot FROM library_quiz_attempts WHERE student_id=:s AND document_id=:d AND version=:v AND activity_id=:a AND submitted_at IS NULL',s=user.id,d=document_id,v=v,a=step_id)
    if active:id,questions=active[0]['id'],active[0]['snapshot']
    else:
        id=uuid.uuid4();questions=a['questions']
        await db.execute(text('INSERT INTO library_quiz_attempts(id,student_id,document_id,version,activity_id,snapshot) VALUES(:id,:s,:d,:v,:a,CAST(:q AS jsonb))'),{'id':id,'s':user.id,'d':document_id,'v':v,'a':step_id,'q':json.dumps(questions)})
    await db.commit();return {'id':id,'questions':public_questions(questions)}
@router.post('/library/{document_id}/path/{step_id}/quiz/{attempt_id}')
async def submit(document_id:uuid.UUID,step_id:str,attempt_id:uuid.UUID,p:Answers,user=Depends(student),db=Depends(get_db)):
    doc,cfg,v,state=await context(db,user,document_id,p.version,True);a=accessible(ordered(cfg),state,step_id)
    found=await rows(db,'SELECT * FROM library_quiz_attempts WHERE id=:id AND student_id=:s AND document_id=:d AND version=:v AND activity_id=:a FOR UPDATE',id=attempt_id,s=user.id,d=document_id,v=v,a=step_id)
    if not found:raise HTTPException(404,'Không tìm thấy lượt ôn tập')
    attempt=found[0]
    if attempt['submitted_at']:return attempt['result']
    await snapshots(db,doc,a['question_ids']);result=grade(attempt['snapshot'],p.answers)
    await db.execute(text('UPDATE library_quiz_attempts SET answers=CAST(:answers AS jsonb),result=CAST(:r AS jsonb),submitted_at=now() WHERE id=:id'),{'answers':json.dumps(p.answers),'r':json.dumps(result),'id':attempt_id})
    if result['passed']:state['completed']=list(set(state.get('completed',[]))|{step_id})
    await save(db,user,document_id,v,state);return result
