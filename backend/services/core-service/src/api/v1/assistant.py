"""Authenticated assistant gateway. Audio frames are relayed, never persisted."""
import os,json,uuid,secrets,asyncio,time,base64,hashlib
from datetime import timedelta
from types import SimpleNamespace
from fastapi import APIRouter,Depends,HTTPException,WebSocket,WebSocketDisconnect
from fastapi.encoders import jsonable_encoder
from pydantic import BaseModel,Field
from sqlalchemy import select,delete
from redis.asyncio import Redis
from src.core.config import settings
from src.core.database import get_db,AsyncSessionLocal
from src.core.security import require_role
from src.models.entities import User,Classroom,ClassroomStudent
from src.models.assistant import AssistantSession,AssistantTask
from src.services.assistant import now,valid_session,execute_tool,declarations,confirm,arm_confirmation,assessment_guard,normalized,verify_sources
from src.services import assistant_provider as provider

router=APIRouter(prefix='/assistant',tags=['Conversational assistant'])
actor=require_role(['STUDENT','TEACHER'])
def redis():return Redis.from_url(settings.REDIS_URL,decode_responses=True,socket_timeout=3,socket_connect_timeout=3)

async def eligible(db,user,workspace):
    if workspace not in ('SUBJECT_TEACHER','STUDENT') or (workspace=='STUDENT')!=(user.role=='STUDENT'):raise HTTPException(403,'Trợ lý chỉ dùng trong không gian học sinh hoặc giáo viên bộ môn')
    from src.services.workspaces import validate_workspace
    await validate_workspace(db,user,workspace)
    from src.services.feature_access import config,feature_enabled
    if not feature_enabled((await config(db))['rules'],workspace,'assistant'):
        raise HTTPException(403,'Trợ lý đã bị tắt trong không gian hiện tại')
    if user.role=='STUDENT':
        from src.services.feature_access import enforce
        await enforce(db,user,SimpleNamespace(url=SimpleNamespace(path='/api/v1/student/notes'),method='GET',headers={'X-Active-Role':workspace}))
        disabled=await db.scalar(select(Classroom.id).join(ClassroomStudent).where(ClassroomStudent.student_id==user.id,ClassroomStudent.is_active.is_(True),Classroom.chatbot_enabled.is_(False)).limit(1))
        if disabled:raise HTTPException(403,'Giáo viên đã tắt trợ lý trong lớp của bạn')

@router.get('/capabilities')
async def capabilities(user=Depends(actor),db=Depends(get_db)):
    return {**provider.capabilities(),'role':user.role,'experimental':True,'raw_audio_stored':False,'max_session_seconds':900,'idle_seconds':90}

class SessionInput(BaseModel):
    workspace:str

@router.post('/sessions')
async def create(payload:SessionInput,user=Depends(actor),db=Depends(get_db)):
    await eligible(db,user,payload.workspace)
    session=AssistantSession(user_id=user.id,workspace=payload.workspace,token_version=user.token_version,expires_at=now()+timedelta(minutes=15))
    db.add(session);await db.commit()
    return await ticket_response(session,user)

async def ticket_response(session,user):
    ticket=secrets.token_urlsafe(32)
    async with redis() as c:
        await c.set('assistant:ticket:'+hashlib.sha256(ticket.encode()).hexdigest(),json.dumps({'session_id':str(session.id),'user_id':str(user.id),'token_version':user.token_version}),ex=60)
    return {'session_id':str(session.id),'expires_at':session.expires_at,'live_ticket':ticket,'ticket_expires_in':60}

@router.post('/sessions/{sid}/ticket')
async def ticket(sid:uuid.UUID,user=Depends(actor),db=Depends(get_db)):
    s=await valid_session(db,user,sid);await eligible(db,user,s.workspace);return await ticket_response(s,user)

class Message(BaseModel):
    message:str=Field(min_length=1,max_length=6000)
    request_id:uuid.UUID

async def dispatch(task_id):
    from src.workers.celery_app import celery_app
    try:await asyncio.to_thread(celery_app.send_task,'tasks.assistant_generate',args=[str(task_id)],retry=False)
    except Exception:
        async with AsyncSessionLocal() as db:
            t=await db.get(AssistantTask,uuid.UUID(str(task_id)))
            if t:t.status='ERROR';t.error='Không gửi được tác vụ tới worker; hãy tạo yêu cầu mới';await db.commit()

async def tool_call(user_id,sid,name,args,call_id):
    async with AsyncSessionLocal() as db:
        user=await db.get(User,uuid.UUID(str(user_id)))
        s=await valid_session(db,user,uuid.UUID(str(sid)),lock=True);await eligible(db,user,s.workspace)
        try:
            result=await execute_tool(db,user,s,name,args,call_id)
            await arm_confirmation(db,s,result.get('task_id') if isinstance(result,dict) else None)
            await db.commit()
        except (HTTPException,ValueError,TypeError,KeyError) as exc:
            await db.rollback();return {'error':str(exc.detail) if isinstance(exc,HTTPException) else 'Tham số công cụ không hợp lệ','status':'BLOCKED'}
    if isinstance(result,dict) and result.pop('dispatch',False):await dispatch(result['task_id'])
    return jsonable_encoder(result)

@router.post('/sessions/{sid}/messages')
async def message(sid:uuid.UUID,payload:Message,user=Depends(actor),db=Depends(get_db)):
    async with redis() as cache:
        key='assistant:busy:'+str(user.id);marker=secrets.token_hex(16)
        if not await cache.set(key,marker,nx=True,ex=180):raise HTTPException(409,'Trợ lý đang xử lý; chờ hoặc kết thúc cuộc gọi hiện tại')
        try:return await process_message(db,user,sid,payload)
        finally:await cache.eval("if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) end return 0",1,key,marker)

async def process_message(db,user,sid,payload):
    s=await valid_session(db,user,sid,lock=True);await eligible(db,user,s.workspace)
    from src.services.feature_access import config
    policy_version=(await config(db))['version']
    previous=await db.scalar(select(AssistantTask).where(AssistantTask.session_id==sid,AssistantTask.request_id==str(payload.request_id)))
    if previous:
        if previous.payload.get('message')!=payload.message:raise HTTPException(409,'request_id đã được dùng với nội dung khác')
        if previous.payload.get('policy_version')!=policy_version:raise HTTPException(409,'Chính sách quyền đã thay đổi; tạo yêu cầu mới')
        await verify_sources(db,user,previous.payload.get('source_ids',[]))
        if previous.result:return previous.result
        raise HTTPException(409,'Yêu cầu đã nhận; xem trạng thái thay vì gửi lặp')
    task=AssistantTask(session_id=s.id,user_id=user.id,request_id=str(payload.request_id),kind='CHAT',status='PROCESSING',payload={'message':payload.message,'policy_version':policy_version})
    db.add(task);await db.flush();tid=task.id
    try:
        result=await confirm(db,user,s,payload.message)
        if result is not None:
            reply={'message':result.get('message') or ('Đã giao bài cho '+str(result.get('students',0))+' học sinh.' if result.get('assignment_id') else 'Đã xử lý xác nhận.'),'results':[result]}
            task.status='COMPLETED';task.result=reply;await db.commit();return reply
        # A new instruction cancels old preview, including before asking a clarifying question.
        if s.pending_id:
            old=await db.get(AssistantTask,s.pending_id)
            if old and old.status=='AWAITING_CONFIRMATION':old.status='CANCELLED'
            s.pending_id=None;s.confirmation=None
        try:await assessment_guard(db,user);restricted=False
        except HTTPException:restricted=True
        if restricted:
            result=await execute_tool(db,user,s,'list_tasks',{},str(payload.request_id)+':restricted')
            reply={'message':'Em đang trong phiên kiểm tra. Trợ lý chỉ hiển thị nhiệm vụ và thời gian, không giải đáp nội dung bài.', 'results':[result],'restricted':True}
            task.status='COMPLETED';task.result=reply;await db.commit();return reply
        if s.history and s.history[-1].get('_policy_version')!=policy_version:s.history=[]
        historical_sources=set(x for item in s.history for x in item.get('_source_ids',[]))
        history=[{k:v for k,v in item.items() if not k.startswith('_')} for item in s.history[-20:]]
        if user.role=='STUDENT' and historical_sources:
            from src.models.workflows import TeachingDocument
            accessible=set(str(x) for x in (await db.scalars(select(TeachingDocument.id).where(TeachingDocument.id.in_([uuid.UUID(x) for x in historical_sources]),TeachingDocument.status=='PUBLISHED'))).all())
            if accessible!=historical_sources:
                history=[];historical_sources=set()
        history.append({'role':'user','parts':[{'text':payload.message}]})
        await db.commit()
        tools=declarations(user.role)
        if restricted:tools=[x for x in tools if x['name'] in {'list_tasks','list_classes','list_notices','open_assignment'}]
        results=[];source_ids=list(historical_sources)
        async with asyncio.timeout(120):
            for turn in range(5):
                content,version=await provider.generate(history,tools)
                calls=[x['functionCall'] for x in content.get('parts',[]) if x.get('functionCall')]
                history.append(content)
                if not calls:break
                responses=[]
                for i,call in enumerate(calls[:4]):
                    if call['name'] not in {t['name'] for t in tools}:result={'status':'BLOCKED','error':'Công cụ không được phép trong phiên kiểm tra'}
                    else:result=await tool_call(user.id,sid,call['name'],call.get('args',{}),f'{payload.request_id}:{turn}:{i}')
                    results.append(result)
                    if call['name'] in {'read_source','find_sources'}:source_ids.extend(x['id'] for x in result.get('sources',[]))
                    responses.append({'functionResponse':{'name':call['name'],'response':{'result':result}}})
                history.append({'role':'user','parts':responses})
            else:raise HTTPException(422,'Yêu cầu có quá nhiều bước; hãy chia nhỏ')
        await db.rollback();s=await valid_session(db,user,sid,lock=True);await eligible(db,user,s.workspace)
        if user.role=='STUDENT':
            from src.models.workflows import TeachingDocument
            if source_ids:
                count=await db.scalar(select(__import__('sqlalchemy').func.count()).select_from(TeachingDocument).where(TeachingDocument.id.in_([uuid.UUID(x) for x in set(source_ids)]),TeachingDocument.status=='PUBLISHED'))
                if count!=len(set(source_ids)):raise HTTPException(409,'Nguồn vừa bị thu hồi; không hiển thị câu trả lời')
            # A quiz may start while generation was pending.
            if not restricted:await assessment_guard(db,user)
        text='\n'.join(x['text'] for x in content.get('parts',[]) if x.get('text') and not x.get('thought')) or 'Đã xử lý công cụ; xem kết quả bên dưới.'
        reply={'message':text,'results':results,'model_version':version,'experimental':True}
        if history:history[-1].update({'_source_ids':list(set(source_ids)),'_policy_version':policy_version})
        s.history=history[-24:];task=await db.get(AssistantTask,tid);task.payload={**task.payload,'source_ids':list(set(source_ids))};task.status='COMPLETED';task.result=reply;task.updated_at=now();await db.commit();return reply
    except Exception as exc:
        await db.rollback();task=await db.get(AssistantTask,tid)
        if task:task.status='ERROR';task.error='Yêu cầu chưa hoàn tất; kiểm tra các tác vụ đã tạo trước khi thử lại';await db.commit()
        if isinstance(exc,HTTPException):raise
        raise HTTPException(502,'Trợ lý lỗi; kiểm tra trạng thái tác vụ, không tự giao lại') from exc

async def visible_task(db,user,s,task):
    from src.services.assistant import policy
    from src.services.feature_access import config
    await verify_sources(db,user,task.payload.get('source_ids',[]))
    if task.kind=='CHAT' and task.payload.get('policy_version')!=(await config(db))['version']:raise HTTPException(409,'Chính sách quyền đã thay đổi')
    path='/teacher/quiz-assignments' if task.kind=='ASSIGN' else '/teacher/documents' if task.kind in {'REVIEW','GENERATE'} else '/student/notes' if user.role=='STUDENT' else '/teacher/overview'
    await policy(db,user,s,path)

@router.get('/tasks/{tid}')
async def task_status(tid:uuid.UUID,user=Depends(actor),db=Depends(get_db)):
    t=await db.scalar(select(AssistantTask).where(AssistantTask.id==tid,AssistantTask.user_id==user.id))
    if not t:raise HTTPException(404,'Không tìm thấy tác vụ của bạn')
    s=await valid_session(db,user,t.session_id,allow_expired=True);await eligible(db,user,s.workspace)
    await visible_task(db,user,s,t)
    return {'task_id':str(t.id),'status':t.status,'kind':t.kind,'result':t.result,'error':t.error}

@router.get('/sessions/{sid}/tasks')
async def session_tasks(sid:uuid.UUID,user=Depends(actor),db=Depends(get_db)):
    s=await valid_session(db,user,sid,allow_expired=True);await eligible(db,user,s.workspace)
    tasks=(await db.scalars(select(AssistantTask).where(AssistantTask.session_id==sid,AssistantTask.user_id==user.id,AssistantTask.kind!='CHAT').order_by(AssistantTask.created_at.desc()).limit(50))).all()
    result=[]
    for t in tasks:
        try:
            await visible_task(db,user,s,t)
            result.append({'task_id':str(t.id),'status':t.status,'kind':t.kind,'result':t.result,'error':t.error})
        except HTTPException as e:result.append({'task_id':str(t.id),'status':'BLOCKED','error':e.detail})
    return result

@router.delete('/sessions/{sid}')
async def close(sid:uuid.UUID,user=Depends(actor),db=Depends(get_db)):
    s=await valid_session(db,user,sid,lock=True);s.expires_at=now();s.confirmation=None;await db.commit();return {'closed':True}

# WebSocket transport lives separately so tools remain testable without a provider.
from src.services.assistant_live import live_gateway
@router.websocket('/live')
async def live(ws:WebSocket):await live_gateway(ws)
