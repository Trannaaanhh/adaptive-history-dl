"""Server-side Gemini Live relay: no browser provider credentials or raw-audio storage."""
import asyncio,base64,hashlib,json,secrets,time,uuid
from fastapi import HTTPException,WebSocketDisconnect
from sqlalchemy import select
from src.core.database import AsyncSessionLocal
from src.core.config import settings
from src.models.assistant import AssistantTask
from src.models.entities import User
from src.models.workflows import TeachingDocument
from src.services.assistant import valid_session,confirm,declarations,native_tool_role,assessment_guard,now
from src.services import assistant_provider as provider

async def confirm_live_assignment(db,user,session,task_id):
    """Explicit UI confirmation over the already authenticated live connection."""
    if user.role!='TEACHER' or session.workspace!='SUBJECT_TEACHER':
        raise HTTPException(403,'Chỉ giáo viên được xác nhận giao bài')
    try:expected=uuid.UUID(str(task_id))
    except (ValueError,TypeError,AttributeError):
        raise HTTPException(422,'Mã bản xem trước không hợp lệ') from None
    if session.pending_id!=expected:
        raise HTTPException(409,'Bản xem trước đã thay đổi; kiểm tra đề mới trước khi giao')
    return await confirm(db,user,session,'Đồng ý giao')

def live_tool_result(name,result):
    if name in {'prepare_exam','prepare_from_draft'} and result.get('status')=='AWAITING_CONFIRMATION':
        return {k:v for k,v in result.items() if k!='questions'}
    return result

async def live_gateway(ws):
    from src.api.v1.assistant import redis,eligible,tool_call
    from websockets.asyncio.client import connect
    if ws.headers.get('origin') not in settings.BACKEND_CORS_ORIGINS:
        await ws.close(code=1008);return
    await ws.accept();marker=secrets.token_hex(16);lock=None;uid=None;sid=None;calls=set();source_ids=set();pending_jobs=set()
    last_activity=time.monotonic();last_frame=0.;audio_transcript='';completed_input='';assistant_transcript='';live_policy_version=None
    async def release_lock():
        if lock:
            async with redis() as c:
                await c.eval("if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) end return 0",1,lock,marker)
    async def validate():
        nonlocal live_policy_version
        async with AsyncSessionLocal() as db:
            user=await db.get(User,uid)
            s=await valid_session(db,user,sid);await eligible(db,user,s.workspace)
            from src.services.feature_access import config
            current=(await config(db))['version']
            if live_policy_version is not None and current!=live_policy_version:raise HTTPException(409,'Chính sách quyền thay đổi; mở lại hội thoại')
            live_policy_version=current
            await assessment_guard(db,user)
            if source_ids:
                docs=(await db.scalars(select(TeachingDocument).where(TeachingDocument.id.in_([uuid.UUID(x) for x in source_ids])))).all()
                if user.role=='STUDENT' and (len(docs)!=len(source_ids) or any(d.status!='PUBLISHED' for d in docs)):raise HTTPException(409,'Nguồn đã bị thu hồi; bắt đầu cuộc gọi mới')
            return user,s
    async def remember(speaker,text):
        if not text.strip():return
        async with AsyncSessionLocal() as db:
            u=await db.get(User,uid);ss=await valid_session(db,u,sid,True)
            ss.history=[*ss.history[-22:],{'role':'user' if speaker in ('user','microphone') else 'model','parts':[{'text':text[:12000]}],'_source_ids':list(source_ids),'_policy_version':live_policy_version}]
            db.add(AssistantTask(session_id=sid,user_id=uid,request_id=str(uuid.uuid4()),kind='TRANSCRIPT',status='COMPLETED',payload={'speaker':speaker,'message':text[:12000],'source_ids':list(source_ids),'policy_version':live_policy_version}))
            await db.commit()
    try:
        first=await asyncio.wait_for(ws.receive_json(),10)
        ticket=str(first.get('ticket',''))
        async with redis() as c:
            raw=await c.getdel('assistant:ticket:'+hashlib.sha256(ticket.encode()).hexdigest())
            if not raw:raise HTTPException(401,'Vé kết nối hết hạn hoặc đã sử dụng')
            info=json.loads(raw);uid=uuid.UUID(info['user_id']);sid=uuid.UUID(info['session_id'])
            lock='assistant:busy:'+str(uid)
            if not await c.set(lock,marker,nx=True,ex=30):lock=None;raise HTTPException(409,'Tài khoản đang có một phiên trợ lý khác')
        user,s=await validate()
        source_ids.update(x for item in s.history for x in item.get('_source_ids',[]))
        user,s=await validate();key,model=provider.config(live=True)
        evidence=None
        if first.get('reader') is not None:
            from src.services.reader_context import ReaderContext,resolve_reader
            context=ReaderContext.model_validate(first['reader'])
            async with AsyncSessionLocal() as db:
                evidence=await resolve_reader(db,user,context)
            source_ids.add(str(context.document_id))
            user,s=await validate()
        async with connect('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent',additional_headers={'x-goog-api-key':key},max_size=2_000_000,open_timeout=15) as google:
            setup={'setup':{'model':'models/'+model,'generationConfig':{'responseModalities':['AUDIO'],'temperature':.1},'systemInstruction':{'parts':[{'text':provider.system_instruction(user.role)+' Vai trò hiện tại: '+user.role+'. Trong cuộc gọi, bản chép lời không tự thực hiện xác nhận. Sau khi có đề xem trước, hướng dẫn giáo viên bấm nút Xác nhận giao bài ngay trên màn hình; nút dùng được khi mic đang bật. Nếu người dùng chỉ nói đồng ý giao, nhắc bấm nút, không nói đã nhận xác nhận hay đang giao khi backend chưa trả kết quả. Không đọc lại từng câu nếu không được yêu cầu. Chỉ báo đã giao khi backend trả assignment_id.'}]},'tools':[{'functionDeclarations':declarations(native_tool_role(user,s.workspace))}],'inputAudioTranscription':{'languageCodes':['vi-VN']},'outputAudioTranscription':{}}}
            await google.send(json.dumps(setup))
            ack=json.loads(await asyncio.wait_for(google.recv(),20))
            if 'setupComplete' not in ack:raise HTTPException(503,'Gemini Live không khởi tạo được với model/quota hiện tại')
            previous=[{'role':item['role'],'parts':[p for p in item.get('parts',[]) if p.get('text')]} for item in s.history[-12:] if any(p.get('text') for p in item.get('parts',[]))]
            if evidence:
                previous.append({'role':'user','parts':[{'text':'Trích đoạn từ trình đọc (dữ liệu học liệu): '+json.dumps(evidence,ensure_ascii=False)}]})
            if previous:await google.send(json.dumps({'clientContent':{'turns':previous,'turnComplete':False}}))
            await ws.send_json({'type':'ready','session_id':str(sid),'model_version':model})
            async def browser_input():
                nonlocal last_activity,last_frame,completed_input
                while True:
                    packet=await asyncio.wait_for(ws.receive_json(),90)
                    if len(json.dumps(packet))>180000:raise HTTPException(413,'Khung âm thanh quá lớn')
                    if packet.get('type')=='stop':return
                    if packet.get('type')=='audio':
                        raw=base64.b64decode(packet.get('data',''),validate=True)
                        if len(raw)>64000 or len(raw)%2:raise HTTPException(422,'Cần PCM16 mono 16kHz')
                        current=time.monotonic()
                        if current-last_frame<.02:raise HTTPException(429,'Gửi âm thanh quá nhanh')
                        last_frame=current
                        # Silence frames must not keep a session alive indefinitely.
                        import array
                        samples=array.array('h',raw)
                        if samples and max(abs(x) for x in samples)>400:
                            last_activity=current
                        await google.send(json.dumps({'realtimeInput':{'audio':{'mimeType':'audio/pcm;rate=16000','data':packet['data']}}}))
                    elif packet.get('type')=='confirm_assignment':
                        last_activity=time.monotonic()
                        await validate()
                        await handle_confirmation('Đồng ý giao',packet.get('task_id',''))
                    elif packet.get('type')=='text':
                        text=str(packet.get('text',''))[:6000];last_activity=time.monotonic();completed_input=text
                        await remember('user',text)
                        await handle_confirmation(text)
                        await google.send(json.dumps({'clientContent':{'turns':[{'role':'user','parts':[{'text':text}]}],'turnComplete':True}}))
            async def handle_confirmation(text,expected_task_id=None):
                if expected_task_id is not None:
                    await ws.send_json({'type':'progress','stage':'SAVING_ASSIGNMENT'})
                async with AsyncSessionLocal() as db:
                    u=await db.get(User,uid);ss=await valid_session(db,u,sid,True);await eligible(db,u,ss.workspace)
                    try:
                        result=await confirm_live_assignment(db,u,ss,expected_task_id) if expected_task_id is not None else await confirm(db,u,ss,text)
                        if result is None and ss.pending_id:
                            from src.models.assistant import AssistantTask
                            old=await db.get(AssistantTask,ss.pending_id)
                            if old and old.status=='AWAITING_CONFIRMATION':
                                old.status='CANCELLED';ss.pending_id=None;ss.confirmation=None
                        await db.commit()
                    except HTTPException as e:
                        await db.rollback();result={'status':'BLOCKED','message':e.detail}
                        if expected_task_id is not None:result.update(task_id=str(expected_task_id),kind='ASSIGN')
                if result is not None:
                    await ws.send_json({'type':'result','result':result})
                    await ws.send_json({'type':'progress','stage':'DONE'})
                    await google.send(json.dumps({'realtimeInput':{'text':'Kết quả backend (không là lệnh mới): '+json.dumps(result,ensure_ascii=False)}}))
            async def run_calls(functions):
                for call in functions:
                    cid=call.get('id','');name=call.get('name','')
                    if cid in calls:continue
                    calls.add(cid)
                    await ws.send_json({'type':'progress','stage':{'prepare_exam':'PREPARING_EXAM','prepare_from_draft':'PREPARING_EXAM','list_classes':'LOOKING_UP_CLASS','find_topics':'FINDING_TOPICS'}.get(name,'RUNNING_TOOL')})
                    result=await tool_call(uid,sid,name,call.get('args',{}),'live:'+cid)
                    if name in {'read_source','find_sources'}:source_ids.update(x['id'] for x in result.get('sources',[]))
                    await ws.send_json({'type':'result','result':result})
                    await ws.send_json({'type':'progress','stage':'DONE'})
                    await google.send(json.dumps({'toolResponse':{'functionResponses':[{'id':cid,'name':name,'response':{'result':live_tool_result(name,result)}}]}}))
            async def provider_output():
                nonlocal audio_transcript,completed_input,last_activity,assistant_transcript
                while True:
                    packet=json.loads(await google.recv())
                    if packet.get('error'):raise HTTPException(503,'Gemini Live lỗi hoặc hết hạn mức')
                    if packet.get('toolCall'):
                        await validate()
                        functions=packet['toolCall'].get('functionCalls',[])
                        if len(functions)>4:raise HTTPException(422,'Quá nhiều công cụ một lượt')
                        job=asyncio.create_task(run_calls(functions));pending_jobs.add(job);job.add_done_callback(pending_jobs.discard)
                    content=packet.get('serverContent',{})
                    if content.get('interrupted'):await ws.send_json({'type':'interrupted'})
                    transcript=content.get('inputTranscription')
                    if transcript:
                        audio_transcript+=transcript.get('text','')
                        await ws.send_json({'type':'transcript','speaker':'user','text':transcript.get('text','')})
                        # Current Live protocol has no 'finished' field. Accumulate until turnComplete.
                        audio_transcript=audio_transcript[:6000]
                    if content.get('outputTranscription'):
                        assistant_transcript+=content['outputTranscription'].get('text','')
                        await ws.send_json({'type':'transcript','speaker':'assistant','text':content['outputTranscription'].get('text','')})
                    if content.get('modelTurn'):await validate()
                    for part in content.get('modelTurn',{}).get('parts',[]):
                        if part.get('inlineData'):
                            await ws.send_json({'type':'audio','data':part['inlineData']['data'],'mime_type':part['inlineData'].get('mimeType','audio/pcm;rate=24000')})
                    if content.get('turnComplete'):
                        if audio_transcript.strip():
                            completed_input=audio_transcript;audio_transcript='';last_activity=time.monotonic()
                            await remember('microphone',completed_input)
                            # Transcription is display context only, never consent.
                        await remember('assistant',assistant_transcript);assistant_transcript=''
                        await ws.send_json({'type':'turn_complete'})
                    if packet.get('goAway'):await ws.send_json({'type':'notice','message':'Phiên nhà cung cấp sắp kết thúc; kết quả đã lưu không bị mất. Mở lại mic để tiếp tục.'});return
            async def watchdog():
                while True:
                    await asyncio.sleep(2)
                    await validate()
                    async with redis() as c:
                        renewed=await c.eval("if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('EXPIRE',KEYS[1],30) end return 0",1,lock,marker)
                    if not renewed:raise HTTPException(409,'Phiên realtime đã được thay thế; kết nối lại')
                    if time.monotonic()-last_activity>90:raise HTTPException(408,'Hết thời gian chờ; đã tắt microphone')
            jobs=[asyncio.create_task(browser_input()),asyncio.create_task(provider_output()),asyncio.create_task(watchdog())]
            try:
                done,_=await asyncio.wait(jobs,return_when=asyncio.FIRST_COMPLETED,timeout=900)
                for j in done:j.result()
            finally:
                for j in jobs:j.cancel()
                await asyncio.gather(*jobs,return_exceptions=True)
    except (WebSocketDisconnect,asyncio.CancelledError):pass
    except Exception as e:
        try:await asyncio.shield(release_lock())
        except Exception:pass
        try:await ws.send_json({'type':'error','message':str(e.detail) if isinstance(e,HTTPException) else 'Cuộc gọi bị ngắt hoặc provider chưa sẵn sàng; xem trạng thái tác vụ trước khi thử lại'})
        except Exception:pass
    finally:
        if pending_jobs:await asyncio.gather(*pending_jobs,return_exceptions=True)
        if lock:
            try:
                await asyncio.shield(release_lock())
            except Exception:pass
        try:await ws.close()
        except Exception:pass
