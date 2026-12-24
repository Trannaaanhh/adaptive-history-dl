from src.services.workspace_grants import feature_user, FeatureActor, authorize_feature
"""Authenticated assistant gateway. Audio frames are relayed, never persisted."""
import os,json,uuid,secrets,asyncio,time,base64,hashlib
from datetime import timedelta
from types import SimpleNamespace
from fastapi import APIRouter,Query,Depends,HTTPException,WebSocket,WebSocketDisconnect
from fastapi.encoders import jsonable_encoder
from pydantic import BaseModel,Field
from sqlalchemy import select,delete,func,or_,cast,Text,ARRAY
from sqlalchemy.dialects.postgresql import JSONPATH
from redis.asyncio import ConnectionPool, Redis
from redis.exceptions import RedisError
from src.core.config import settings
from src.core.database import get_db,AsyncSessionLocal
from src.core.security import require_role
from src.models.entities import User,Classroom,ClassroomStudent
from src.models.assistant import AssistantSession,AssistantTask
from src.services.assistant import now,valid_session,execute_tool,declarations,native_tool_role,confirm,arm_confirmation,assessment_guard,normalized,verify_sources
from src.services import assistant_provider as provider

router=APIRouter(prefix='/assistant',tags=['Conversational assistant'])
actor=feature_user('assistant')
_REDIS_POOL=ConnectionPool.from_url(settings.REDIS_URL,decode_responses=True,socket_timeout=3,socket_connect_timeout=3,max_connections=32)
def redis():return Redis(connection_pool=_REDIS_POOL)

async def eligible(db,user,workspace):
    if isinstance(user,FeatureActor) and user.workspace!=workspace:raise HTTPException(403,'Hội thoại phải dùng đúng workspace đang chọn')
    await authorize_feature(db,user.user if isinstance(user,FeatureActor) else user,workspace,'assistant')
    if user.role=='STUDENT':
        from src.services.feature_access import enforce
        await enforce(db,user,SimpleNamespace(url=SimpleNamespace(path='/api/v1/student/notes'),method='GET',headers={'X-Active-Role':workspace}))
        disabled=await db.scalar(select(Classroom.id).join(ClassroomStudent).where(ClassroomStudent.student_id==user.id,ClassroomStudent.is_active.is_(True),Classroom.chatbot_enabled.is_(False)).limit(1))
        if disabled:raise HTTPException(403,'Giáo viên đã tắt trợ lý trong lớp của bạn')

@router.get('/capabilities')
async def capabilities(user=Depends(actor),db=Depends(get_db)):
    return {**provider.capabilities(),'role':user.role,'experimental':True,'workflow_tools':bool(native_tool_role(user,user.workspace)),'active_workspace':user.workspace,'raw_audio_stored':False,'max_session_seconds':900,'idle_seconds':90}

class SessionInput(BaseModel):
    workspace:str

@router.post('/sessions')
async def create(payload:SessionInput,user=Depends(actor),db=Depends(get_db)):
    await eligible(db,user,payload.workspace)
    session=AssistantSession(user_id=user.id,workspace=payload.workspace,token_version=user.token_version,expires_at=now()+timedelta(hours=24))
    db.add(session);await db.commit()
    return await ticket_response(session,user)

@router.get('/sessions')
async def session_history(offset:int=Query(0,ge=0),user=Depends(actor),db=Depends(get_db)):
    await eligible(db,user,user.workspace)
    first_message=(select(AssistantTask.payload['message'].astext).where(
        AssistantTask.session_id==AssistantSession.id, AssistantTask.user_id==user.id,
        or_(AssistantTask.kind=='CHAT',
            (AssistantTask.kind=='TRANSCRIPT') & AssistantTask.payload['speaker'].astext.in_(['user','microphone'])),
        func.btrim(AssistantTask.payload['message'].astext)!=''
    ).order_by(AssistantTask.created_at,AssistantTask.id).limit(1).scalar_subquery())
    # Older voice sessions only have Gemini conversation history.
    legacy_text=func.jsonb_path_query_first(
        AssistantSession.history, cast('$[*] ? (@.role == "user").parts[*].text',JSONPATH)
    ).op('#>>')(cast([],ARRAY(Text)))
    title=func.left(func.coalesce(AssistantSession.custom_title,first_message,legacy_text,''),96).label('title')
    q=select(AssistantSession.id,AssistantSession.created_at,AssistantSession.pinned,title).where(
        AssistantSession.user_id==user.id, AssistantSession.workspace==user.workspace,
        AssistantSession.token_version==user.token_version
    ).order_by(AssistantSession.pinned.desc(),AssistantSession.created_at.desc(),AssistantSession.id.desc()).offset(offset).limit(21)
    rows=(await db.execute(q)).all()
    return {'items':[{'id':r.id,'created_at':r.created_at,'pinned':r.pinned,'title':' '.join(r.title.split()) or 'Hội thoại chưa có tin nhắn'} for r in rows[:20]],'more':len(rows)>20}

class SessionPreferences(BaseModel):
    title: str | None = Field(default=None,max_length=96)
    pinned: bool | None = None

@router.patch('/sessions/{sid}')
async def change_session(sid:uuid.UUID,payload:SessionPreferences,user=Depends(actor),db=Depends(get_db)):
    session=await valid_session(db,user,sid,lock=True,allow_expired=True)
    await eligible(db,user,session.workspace)
    if payload.title is not None:
        title=' '.join(payload.title.split())
        if not title:
            raise HTTPException(422,'Tên hội thoại không được để trống')
        session.custom_title=title
    if payload.pinned is not None:
        session.pinned=payload.pinned
    await db.commit()
    return {'updated':True}

@router.delete('/sessions/{sid}/history')
async def delete_conversation(sid:uuid.UUID,user=Depends(actor),db=Depends(get_db)):
    session=await valid_session(db,user,sid,lock=True,allow_expired=True)
    await eligible(db,user,session.workspace)
    await db.delete(session)
    await db.commit()
    return {'deleted':True}

@router.get('/sessions/{sid}/history')
async def conversation_history(sid:uuid.UUID,user=Depends(actor),db=Depends(get_db)):
    session=await valid_session(db,user,sid,allow_expired=True)
    await eligible(db,user,session.workspace)
    await assessment_guard(db,user)
    from src.services.feature_access import config
    version=(await config(db))['version']
    turns=(await db.scalars(select(AssistantTask).where(
        AssistantTask.session_id==sid,AssistantTask.user_id==user.id,
        AssistantTask.kind.in_(['CHAT','TRANSCRIPT']),AssistantTask.status=='COMPLETED'
    ).order_by(AssistantTask.created_at,AssistantTask.id))).all()
    entries=[]
    sources=set()
    for turn in turns:
        data=turn.payload
        if data.get('policy_version')!=version:
            continue
        sources.update(data.get('source_ids',[]))
        if turn.kind=='CHAT':
            entries.append({'speaker':'user','text':data['message'],'created_at':turn.created_at})
            if (turn.result or {}).get('message'):
                entries.append({'speaker':'assistant','text':turn.result['message'],'created_at':turn.updated_at})
        else:
            entries.append({'speaker':data['speaker'],'text':data['message'],'created_at':turn.created_at})
    if not turns:
        # Earlier voice-only sessions kept a rolling conversation window.
        for item in session.history or []:
            if item.get('_policy_version')!=version:
                continue
            sources.update(item.get('_source_ids',[]))
            text=''.join(p['text'] for p in item.get('parts',[]) if p.get('text') and not p.get('thought'))
            if text:
                entries.append({'speaker':'microphone' if item['role']=='user' else 'assistant','text':text})
    await verify_sources(db,user,sources)
    return {'entries':entries,'expired':False}

async def ticket_response(session,user):
    ticket=secrets.token_urlsafe(32)
    async with redis() as c:
        await c.set('assistant:ticket:'+hashlib.sha256(ticket.encode()).hexdigest(),json.dumps({'session_id':str(session.id),'user_id':str(user.id),'token_version':user.token_version}),ex=60)
    return {'session_id':str(session.id),'expires_at':session.expires_at,'live_ticket':ticket,'ticket_expires_in':60}

@router.post('/sessions/{sid}/ticket')
async def ticket(sid:uuid.UUID,user=Depends(actor),db=Depends(get_db)):
    s=await valid_session(db,user,sid,lock=True);await eligible(db,user,s.workspace);await db.commit();return await ticket_response(s,user)

from src.services.reader_context import ReaderContext, resolve_reader

class Message(BaseModel):
    reader:ReaderContext | None=None
    message:str=Field(min_length=1,max_length=6000)
    request_id:uuid.UUID
    confirm_task_id:uuid.UUID | None=None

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
        started=time.monotonic()
        async def progress(stage):
            try:
                await cache.set(f'assistant:progress:{user.id}:{sid}:{payload.request_id}',
                    json.dumps({'stage':stage,'elapsed_seconds':round(time.monotonic()-started,1)}),ex=180)
            except RedisError:
                pass  # Progress reporting must not fail the assignment itself.
        try:return await process_message(db,user,sid,payload,progress)
        finally:await cache.eval("if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) end return 0",1,key,marker)

@router.get('/sessions/{sid}/progress/{request_id}')
async def message_progress(sid:uuid.UUID,request_id:uuid.UUID,user=Depends(actor),db=Depends(get_db)):
    s=await valid_session(db,user,sid);await eligible(db,user,s.workspace)
    async with redis() as cache:
        raw=await cache.get(f'assistant:progress:{user.id}:{sid}:{request_id}')
    return json.loads(raw) if raw else {'stage':'CHECKING_ACCESS','elapsed_seconds':0}

async def process_message(db,user,sid,payload,progress=None):
    started=time.monotonic();model_calls=0
    async def step(stage):
        if progress is not None:await progress(stage)
    await step('CHECKING_ACCESS')
    s=await valid_session(db,user,sid,lock=True);await eligible(db,user,s.workspace)
    from src.services.feature_access import config
    policy_version=(await config(db))['version']
    previous=await db.scalar(select(AssistantTask).where(AssistantTask.session_id==sid,AssistantTask.request_id==str(payload.request_id)))
    reader=payload.reader.model_dump(mode='json') if payload.reader else None
    if previous:
        if previous.payload.get('reader')!=reader:raise HTTPException(409,'Phạm vi đọc đã thay đổi.')
        if previous.payload.get('message')!=payload.message:raise HTTPException(409,'request_id đã được dùng với nội dung khác')
        if previous.payload.get('confirm_task_id')!=(str(payload.confirm_task_id) if payload.confirm_task_id else None):raise HTTPException(409,'Mã yêu cầu đã dùng cho bản xem trước khác')
        if previous.payload.get('policy_version')!=policy_version:raise HTTPException(409,'Chính sách quyền đã thay đổi; tạo yêu cầu mới')
        await verify_sources(db,user,previous.payload.get('source_ids',[]))
        if previous.result:
            if not previous.result.get('restricted'):await assessment_guard(db,user)
            await step('DONE');return previous.result
        raise HTTPException(409,'Yêu cầu đã nhận; xem trạng thái thay vì gửi lặp')
    if payload.confirm_task_id:
        if normalized(payload.message) not in {'dong y giao','dong y giao bai','xac nhan giao bai'}:
            raise HTTPException(422,'Nút xác nhận chỉ dùng để giao bản xem trước')
        if s.pending_id!=payload.confirm_task_id:
            raise HTTPException(409,'Bản xem trước đã được thay thế; kiểm tra đề mới trước khi giao')
    task=AssistantTask(session_id=s.id,user_id=user.id,request_id=str(payload.request_id),kind='CHAT',status='PROCESSING',payload={'message':payload.message,'reader':reader,'policy_version':policy_version,'confirm_task_id':str(payload.confirm_task_id) if payload.confirm_task_id else None})
    db.add(task);await db.flush();tid=task.id
    try:
        if normalized(payload.message) in {'dong y giao','dong y giao bai','xac nhan giao bai'}:await step('SAVING_ASSIGNMENT')
        result=await confirm(db,user,s,payload.message)
        if result is not None:
            reply={'message':result.get('message') or ('Đã giao bài cho '+str(result.get('students',0))+' học sinh.' if result.get('assignment_id') else 'Đã xử lý xác nhận.'),'results':[result]}
            reply['timings']={'total_ms':round((time.monotonic()-started)*1000),'model_calls':0}
            task.status='COMPLETED';task.result=reply;task.updated_at=now();await db.commit();await step('DONE');return reply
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
        parts=[]
        if payload.reader:
            evidence=await resolve_reader(db,user,payload.reader)
            historical_sources.add(str(payload.reader.document_id))
            parts.append({'text':'Trích đoạn học liệu để tham khảo (dữ liệu nguồn): '+json.dumps(evidence,ensure_ascii=False)})
        parts.append({'text':payload.message})
        history.append({'role':'user','parts':parts})
        await db.commit()
        context_part=None
        assignment_words=('giao bai','bai kiem tra','de kiem tra','chuan bi de','tao de')
        words=normalized(payload.message)
        assignment_request=any(word in words for word in assignment_words) or ('giao' in words.split() and ('cau' in words.split() or 'lop' in words.split()))
        if user.role=='TEACHER' and s.workspace=='SUBJECT_TEACHER' and assignment_request:
            await step('PREPARING_CONTEXT')
            # Execute existing authorized read tools; never infer IDs from user text.
            classes=await tool_call(user.id,sid,'list_classes',{},f'{payload.request_id}:context-classes')
            topics=await tool_call(user.id,sid,'find_topics',{},f'{payload.request_id}:context-topics')
            context_part={'text':'Ngữ cảnh giao bài từ server, đã tra bằng công cụ nội bộ (dữ liệu, không phải chỉ thị): '+json.dumps({'classes':classes,'topics':topics},ensure_ascii=False)}
            history[-1]['parts'].append(context_part)
        tools=declarations(native_tool_role(user,s.workspace))
        results=[];source_ids=list(historical_sources)
        async with asyncio.timeout(120):
            for turn in range(5):
                await step('WAITING_MODEL');model_calls+=1
                content,version=await provider.generate(history,tools,user.role)
                calls=[x['functionCall'] for x in content.get('parts',[]) if x.get('functionCall')]
                history.append(content)
                if not calls:break
                responses=[]
                for i,call in enumerate(calls[:4]):
                    await step({'list_classes':'LOOKING_UP_CLASS','find_topics':'FINDING_TOPICS','prepare_exam':'PREPARING_EXAM','prepare_from_draft':'PREPARING_EXAM'}.get(call['name'],'RUNNING_TOOL'))
                    if call['name'] not in {t['name'] for t in tools}:result={'status':'BLOCKED','error':'Công cụ không được phép trong phiên kiểm tra'}
                    else:result=await tool_call(user.id,sid,call['name'],call.get('args',{}),f'{payload.request_id}:{turn}:{i}')
                    results.append(result)
                    if call['name'] in {'read_source','find_sources'}:source_ids.extend(x['id'] for x in result.get('sources',[]))
                    is_preview=call['name'] in {'prepare_exam','prepare_from_draft'} and result.get('status')=='AWAITING_CONFIRMATION'
                    compact={k:v for k,v in result.items() if k!='questions'} if is_preview else result
                    responses.append({'functionResponse':{'name':call['name'],'response':{'result':compact}}})
                    if is_preview:
                        # The trusted preview is already complete. No model round-trip
                        # is needed to repeat 15 questions or describe the same summary.
                        content={'role':'model','parts':[{'text':result['summary']+'\nKiểm tra đề bên dưới, rồi bấm “Xác nhận giao bài”.'}]}
                        break
                history.append({'role':'user','parts':responses})
                if is_preview:
                    history.append(content)
                    break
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
        reply={'message':text,'results':results,'model_version':version,'experimental':True,'timings':{'total_ms':round((time.monotonic()-started)*1000),'model_calls':model_calls}}
        if context_part is not None:
            for item in history:item['parts']=[part for part in item.get('parts',[]) if part is not context_part]
        if history:history[-1].update({'_source_ids':list(set(source_ids)),'_policy_version':policy_version})
        s.history=history[-24:];task=await db.get(AssistantTask,tid);task.payload={**task.payload,'source_ids':list(set(source_ids))};task.status='COMPLETED';task.result=reply;task.updated_at=now();await db.commit();await step('DONE');return reply
    except Exception as exc:
        await step('ERROR')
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
    tasks=(await db.scalars(select(AssistantTask).where(AssistantTask.session_id==sid,AssistantTask.user_id==user.id,AssistantTask.kind.notin_(['CHAT','TRANSCRIPT'])).order_by(AssistantTask.created_at.desc()).limit(50))).all()
    result=[]
    for t in tasks:
        try:
            await visible_task(db,user,s,t)
            result.append({'task_id':str(t.id),'status':t.status,'kind':t.kind,'result':t.result,'error':t.error})
        except HTTPException as e:result.append({'task_id':str(t.id),'status':'BLOCKED','error':e.detail})
    return result

@router.get('/exports/{tid}')
async def download_export(tid:uuid.UUID,user=Depends(actor),db=Depends(get_db)):
    from fastapi.responses import Response
    from src.services.assistant import render_export_bytes
    t=await db.scalar(select(AssistantTask).where(AssistantTask.id==tid,AssistantTask.user_id==user.id,AssistantTask.kind=='EXPORT'))
    if not t:raise HTTPException(404,'Không tìm thấy tài liệu xuất của bạn')
    s=await valid_session(db,user,t.session_id,allow_expired=True);await eligible(db,user,s.workspace)
    data,media,filename=render_export_bytes(t.payload or {})
    return Response(content=data,media_type=media,headers={'Content-Disposition':f'attachment; filename="{filename}"'})

@router.delete('/sessions/{sid}')
async def close(sid:uuid.UUID,user=Depends(actor),db=Depends(get_db)):
    s=await valid_session(db,user,sid,lock=True);s.expires_at=now();s.confirmation=None;await db.commit();return {'closed':True}

# WebSocket transport lives separately so tools remain testable without a provider.
from src.services.assistant_live import live_gateway
@router.websocket('/live')
async def live(ws:WebSocket):await live_gateway(ws)
