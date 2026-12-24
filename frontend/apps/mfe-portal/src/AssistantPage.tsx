import {selectedWorkspace} from '../../shell/src/components/RoleContextSwitcher';
import {useEffect,useRef,useState} from 'react';
import {apiFetch,authorizedFetch,type RemoteAppProps} from '@adaptive-history/shared-types';
import {WorkflowFrame} from '../../shell/src/components/WorkflowUI';
import {useAssistantVoice} from './useAssistantVoice';
import './AssistantPage.css';
type Props={role:'STUDENT'|'TEACHER';onNavigate?:RemoteAppProps['onNavigate']};
type Entry={speaker:string;text:string;created_at?:string;results?:any[]};
const cleanNotice=(text:string)=>text.replace(/Google\s+Gemini(?:\s+Live)?|Gemini(?:\s+Live)?/gi,'trợ lý');
const labels:Record<string,string>={QUEUED:'Đang chờ xử lý',PROCESSING:'Đang soạn',DRAFT:'Bản nháp cần rà soát',WAITING_REVIEW:'Chờ duyệt',AWAITING_CONFIRMATION:'Chờ xác nhận',COMPLETED:'Hoàn thành',ERROR:'Có lỗi',STALE:'Dữ liệu đã thay đổi',CANCELLED:'Đã hủy',BLOCKED:'Chưa thể thực hiện',EXPIRED:'Xác nhận hết hạn'};
const progressLabels:Record<string,string>={SENDING:'Đang gửi yêu cầu',CHECKING_ACCESS:'Đang kiểm tra quyền và hội thoại',PREPARING_CONTEXT:'Đang tra lớp và chủ đề',WAITING_MODEL:'Đang chờ trợ lý phân tích yêu cầu',LOOKING_UP_CLASS:'Đang tìm lớp được phân công',FINDING_TOPICS:'Đang tìm chủ đề và câu đủ điều kiện',PREPARING_EXAM:'Đang lấy câu hỏi và tạo đề xem trước',RUNNING_TOOL:'Đang xử lý yêu cầu',SAVING_ASSIGNMENT:'Đang kiểm tra đề và lưu bài giao',DONE:'Đã xử lý xong',ERROR:'Yêu cầu chưa hoàn tất'};
function ChatIcon({kind}:{kind:'robot'|'mic'|'sidebar'}){
 return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
   {kind==='sidebar'?<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></>:
    kind==='mic'?<><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4m-3 0h6"/></>:
    <><rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4M2 12v4m20-4v4m-13-4h.5m5.5 0h.5M10 16h4"/><circle cx="12" cy="3" r="1"/></>}
 </svg>;
}
export default function AssistantPage({role,onNavigate}:Props){
 const[entries,setEntries]=useState<Entry[]>([]),[text,setText]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[caps,setCaps]=useState<any>(null),[tasks,setTasks]=useState<Record<string,any>>({});
 const session=useRef(''),mounted=useRef(true),request=useRef<AbortController|null>(null),attempt=useRef<{text:string;id:string;taskId?:string}|null>(null);
 const[progress,setProgress]=useState<{stage:string;seconds:number}|null>(null);
 const voiceConfirmation=useRef<string|null>(null);
 const [historyOpen,setHistoryOpen]=useState(false),[archived,setArchived]=useState(false);
 const [sessions,setSessions]=useState<{id:string;created_at:string;title:string;pinned:boolean}[]>([]),[more,setMore]=useState(false);
 const [menuId,setMenuId]=useState('');
 async function manageSession(row:typeof sessions[number],action:'pin'|'rename'|'delete'){
   setMenuId('');
   let body;
   if(action==='rename'){
     const title=window.prompt('Tên hội thoại mới',row.title)?.trim();
     if(!title||title===row.title)return;
     if(title.length>96){setError('Tên hội thoại tối đa 96 ký tự.');return;}
     body={title};
   }else if(action==='pin')body={pinned:!row.pinned};
   else if(!window.confirm('Xóa hội thoại “'+row.title+'” và các tin nhắn trong phiên này?'))return;
   setBusy(true);setError('');
   try{
     const path='/api/v1/assistant/sessions/'+row.id;
     if(action==='delete'){
       await apiFetch(path+'/history',{method:'DELETE'});
       if(session.current===row.id){
         session.current='';attempt.current=null;setArchived(false);setEntries([]);setTasks({});setText('');
       }
     }else await apiFetch(path,{method:'PATCH',body:JSON.stringify(body)});
     await loadSessions();
   }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 async function loadSessions(offset=0){
   setBusy(true);setError('');
   try {
     const page=await apiFetch<{items:typeof sessions;more:boolean}>('/api/v1/assistant/sessions?offset='+offset);
     setSessions(old=>offset?[...old,...page.items]:page.items);setMore(page.more);setHistoryOpen(true);
   } catch(e){setError((e as Error).message);} finally{setBusy(false);}
 }
 async function openHistory(id:string){
   setBusy(true);setError('');
   try {
     const history=await apiFetch<{entries:Entry[];expired:boolean}>('/api/v1/assistant/sessions/'+id+'/history');
     session.current=id;attempt.current=null;setEntries(history.entries);setArchived(false);
     setText('');setTasks({});if(window.matchMedia('(max-width: 700px)').matches)setHistoryOpen(false);
   } catch(e){setError((e as Error).message);} finally{setBusy(false);}
 }
 const append=(item:Entry)=>{if(mounted.current)setEntries(x=>[...x,{created_at:new Date().toISOString(),...item}]);};
 const {live,status,start,stop,socket,ready}=useAssistantVoice({ensureSession,setError,onResult:r=>{
  showResults([r]);
  if(voiceConfirmation.current===r.task_id){voiceConfirmation.current=null;setBusy(false);setProgress(null);}
 },onProgress:stage=>setProgress(stage==='DONE'?null:{stage,seconds:0}),onTranscript:(speaker,text)=>{
   const label=speaker==='user'?'microphone':'assistant';
   setEntries(old=>{const last=old[old.length-1];return last&&!last.results&&last.speaker===label?[...old.slice(0,-1),{...last,text:last.text+text}]:[...old,{speaker:label,text,created_at:new Date().toISOString()}];});
 }});
 useEffect(()=>{
  if(!live&&voiceConfirmation.current){
   voiceConfirmation.current=null;setBusy(false);setProgress(null);
   setError('Cuộc gọi đã ngắt trước khi nhận kết quả. Kiểm tra bài đã giao trước khi thử lại.');
  }
 },[live]);
 useEffect(()=>{mounted.current=true;if(window.matchMedia("(min-width: 701px)").matches)void loadSessions();apiFetch('/api/v1/assistant/capabilities').then(setCaps).catch(e=>setError(e.message));const expire=()=>{session.current='';};window.addEventListener('ah-session-expired',expire);return()=>{mounted.current=false;request.current?.abort();window.removeEventListener('ah-session-expired',expire);};},[]);
 async function ensureSession(){if(session.current)return session.current;const r=await apiFetch<any>('/api/v1/assistant/sessions',{method:'POST',body:JSON.stringify({workspace:selectedWorkspace()})});session.current=r.session_id;return session.current;}
 function showResults(results:any[]){for(const r of results){announceAssignment(r);if(r?.task_id)setTasks(old=>({...old,[r.task_id]:r}));}append({speaker:'assistant',text:'Kết quả hệ thống',results});}
 useEffect(()=>{const ids=Object.keys(tasks).filter(k=>['QUEUED','PROCESSING'].includes(tasks[k].status));if(!ids.length)return;let active=true;const timer=setInterval(()=>{for(const id of ids)apiFetch<any>('/api/v1/assistant/tasks/'+id).then(t=>{if(active)setTasks(old=>({...old,[id]:t}));}).catch(()=>{});},2000);return()=>{active=false;clearInterval(timer);};},[tasks]);
 function announceAssignment(result:any){
  if(result?.assignment_id&&result.status==='COMPLETED'){
   dispatchEvent(new CustomEvent('ah-assignment-created',{detail:{assignmentId:result.assignment_id,classroomId:result.classroom_id}}));
   dispatchEvent(new Event('ah-work-items-changed'));
  }
 }
 async function send(value:string,taskId?:string){
  if(!value.trim()||busy||voiceConfirmation.current)return;
  if(taskId&&socket.current?.readyState===1){
   voiceConfirmation.current=taskId;setBusy(true);setError('');setProgress({stage:'SAVING_ASSIGNMENT',seconds:0});
   append({speaker:'user',text:'Xác nhận giao bài'});
   try{socket.current.send(JSON.stringify({type:'confirm_assignment',task_id:taskId}));}
   catch{voiceConfirmation.current=null;setBusy(false);setProgress(null);setError('Chưa gửi được xác nhận. Kiểm tra kết nối trước khi thử lại.');}
   return;
  }
  // Bind button confirmations to the exact preview through the authenticated API.
  if(!taskId&&socket.current?.readyState===1){append({speaker:'user',text:value});socket.current.send(JSON.stringify({type:'text',text:value}));setText('');return;}
  setBusy(true);setError('');setProgress({stage:taskId?'SAVING_ASSIGNMENT':'SENDING',seconds:0});
  append({speaker:'user',text:value});setText('');request.current=new AbortController();
  const signal=request.current.signal,started=Date.now();let polling=true,timer:ReturnType<typeof setTimeout>|undefined;
  try{
   await ensureSession();
   const id=attempt.current?.text===value&&attempt.current.taskId===taskId?attempt.current.id:crypto.randomUUID();
   attempt.current={text:value,id,taskId};
   const poll=async()=>{
    try{
     const state=await apiFetch<{stage:string}>('/api/v1/assistant/sessions/'+session.current+'/progress/'+id,{signal});
     if(polling&&mounted.current)setProgress({stage:state.stage,seconds:Math.floor((Date.now()-started)/1000)});
    }catch{/* The message request remains authoritative if progress is unavailable. */}
    finally{if(polling&&!signal.aborted)timer=setTimeout(()=>void poll(),1000);}
   };
   timer=setTimeout(()=>void poll(),600);
   const reply=await apiFetch<any>('/api/v1/assistant/sessions/'+session.current+'/messages',{method:'POST',signal,body:JSON.stringify({message:value,request_id:id,...(taskId?{confirm_task_id:taskId}:{})})});
   append({speaker:'assistant',text:reply.message,results:reply.results});
   for(const r of reply.results||[]){announceAssignment(r);if(r.task_id)setTasks(old=>({...old,[r.task_id]:r}));}
   attempt.current=null;
  }catch(e){if(mounted.current)setError((e as Error).message);}
  finally{
   polling=false;clearTimeout(timer);
   if(mounted.current){
    setBusy(false);setProgress(null);
    const activeSession=session.current;
    if(activeSession)apiFetch<any[]>('/api/v1/assistant/sessions/'+activeSession+'/tasks').then(rows=>{if(mounted.current&&session.current===activeSession)setTasks(old=>({...old,...Object.fromEntries(rows.map(t=>[t.task_id,t]))}));}).catch(()=>{});
   }
  }
 }
 function navigate(n:any){stop();const url=new URL(location.href);for(const k of ['assignmentId','documentId','classroomId'])if(n[k])url.searchParams.set(k==='documentId'?(n.tab==='studio'?'studioSourceDocument':'documentId'):k,n[k]);history.replaceState({},'',url);onNavigate?.(n.tab);}
 const assistantLabel=role==='STUDENT'?'Trợ lý học tập':'Trợ lý giáo viên';
 const userLabel=role==='STUDENT'?'Học sinh':'Giáo viên';
 async function downloadExport(url:string,filename:string){
   setError('');
   try{
     const r=await authorizedFetch(url);
     if(!r.ok)throw new Error('Không tải được tài liệu đã xuất.');
     const blobUrl=URL.createObjectURL(await r.blob());
     const a=document.createElement('a');a.href=blobUrl;a.download=filename||'tai_lieu.docx';a.click();
     setTimeout(()=>URL.revokeObjectURL(blobUrl),1500);
   }catch(e){setError((e as Error).message);}
 }
 const renderLinkedText=(raw:string)=>raw.split(/(https?:\/\/[^\s)<>]+)/g).map((part,idx)=>/^https?:\/\//.test(part)?<a key={idx} href={part} target="_blank" rel="noreferrer">{part}</a>:part);
 const shown:Entry[]=entries.length?entries:[{speaker:'assistant',text:role==='STUDENT'?'Bạn muốn hỏi về bài học nào?':'Bạn muốn chuẩn bị bài gì?'}];
 const renderResult=(r:any,i:number)=>{
   if(r.task_id&&tasks[r.task_id])r={...r,...tasks[r.task_id]};
   if(r.kind==='ASSIGN'&&r.result)r={...r,...r.result};
   const exp=r.export||(r.result?.download_url?r.result:null);
   return <section className="assistant-result" key={i}><strong>{labels[r.status]||'Thông tin từ hệ thống'}</strong>{r.summary&&<p>{r.summary}</p>}{r.message&&<p>{r.message}</p>}{r.error&&<p role="alert">{cleanNotice(r.error)}</p>}{r.assignment_id&&<p>Đã tạo bài: {r.students??'—'} học sinh · {r.questions??'—'} câu · {r.duration_minutes??'—'} phút.</p>}{r.confirm_phrase&&r.status==='AWAITING_CONFIRMATION'&&<p>Kiểm tra bản xem trước{role==='TEACHER'&&r.kind==='ASSIGN'?' rồi bấm “Xác nhận giao bài”':', sau đó gõ “'+r.confirm_phrase+'” và bấm Gửi'}. Gõ “Hủy” để bỏ.</p>}{role==='TEACHER'&&r.kind==='ASSIGN'&&r.status==='AWAITING_CONFIRMATION'&&r.task_id&&<div className="assistant-assignment-actions"><button type="button" disabled={busy} onClick={()=>void send('Đồng ý giao',r.task_id)}>Xác nhận giao bài</button>{live&&<small>Bấm nút để giao ngay khi mic đang bật. Lời nói chưa tự xác nhận giao bài.</small>}</div>}{r.navigation&&<button onClick={()=>navigate(r.navigation)}>{r.assignment_id?'Xem bài đã giao':'Mở nội dung'}</button>}{exp?.download_url&&<div className="assistant-export-card"><div><strong>{exp.title||'Tài liệu đã tạo'}</strong><p>{exp.filename}</p></div><button type="button" onClick={()=>void downloadExport(exp.download_url,exp.filename)}>Tải file ({exp.filename})</button></div>}{Array.isArray(r.external_sources)&&r.external_sources.length>0&&<div className="assistant-ref-list" aria-label="Nguồn tham khảo bên ngoài">{r.external_sources.map((s:any,idx:number)=><article className="assistant-ref-item" key={idx}><strong>{s.title}</strong>{s.source&&<small> · {s.source}</small>}<a href={s.url} target="_blank" rel="noreferrer">{s.url}</a>{s.excerpt&&<p>{s.excerpt}</p>}</article>)}</div>}{r.topics&&<div aria-label="Danh sách chủ đề"><p>{r.total} chủ đề phù hợp</p>{r.topics.map((t:any)=><article key={t.id}><strong>{t.selection_number}. {t.title}</strong><p>Mã: {t.code} · {t.eligible_question_count} câu đủ điều kiện</p><button disabled={busy} onClick={()=>void send('Tôi chọn chủ đề '+t.title+' (mã '+t.code+'). Giữ các yêu cầu lớp, số câu và thời lượng đã trao đổi.')}>Chọn chủ đề {t.title}</button></article>)}{r.next_offset!=null&&<button disabled={busy} onClick={()=>void send('Xem tiếp danh sách chủ đề với từ khóa '+JSON.stringify(r.query||'')+', offset '+r.next_offset+'.')}>Xem thêm chủ đề</button>}<p>Có thể nói hoặc gõ “Chọn số …” theo danh sách vừa xem.</p></div>}{r.classes?.map((c:any)=><p key={c.id}>{c.name} · Khối {c.grade} · {c.school_year}</p>)}{r.tasks?.map((t:any,i:number)=><article key={i}><b>{t.title}</b><p>{t.status==='COMPLETED'?'Đã nộp':'Chưa nộp'} · Hạn: {t.due_at?new Date(t.due_at).toLocaleString('vi-VN'):'Không đặt'}</p>{role==='STUDENT'&&<button onClick={()=>navigate({tab:'assignments',assignmentId:t.assignment_id})}>Mở bài</button>}</article>)}{r.notices?.map((n:any,j:number)=><article key={j}><b>{n.title}</b><p>{n.body}</p></article>)}{r.sources?.map((s:any)=><article key={s.id}><b>{s.title}</b>{role==='STUDENT'&&s.navigation&&<button onClick={()=>navigate(s.navigation)}>Mở học liệu</button>}{s.source_url&&<a href={s.source_url} target="_blank" rel="noreferrer">Xem nguồn</a>}{s.text&&<details><summary>Nội dung nguồn</summary><p>{s.text}</p></details>}</article>)}{Array.isArray(r.questions)&&<details><summary>Xem {r.questions.length} câu trong bản xem trước</summary>{r.questions.map((q:any,j:number)=><article key={j}><b>{j+1}. {q.content}</b>{q.options?.map((o:string,k:number)=><p key={k}>{'ABCD'[k]}. {o}</p>)}<p>{q.explanation}</p></article>)}</details>}{r.result?.draft_id&&<p>Bản nháp đã lưu. Có thể yêu cầu “Đọc bản nháp {r.result.draft_id}” để rà soát.</p>}</section>;
 };
 const detachedTasks=Object.entries(tasks).filter(([id])=>!entries.some(e=>e.results?.some(r=>r.task_id===id)));
 return <WorkflowFrame role={role} title={role==='TEACHER'?'Trợ lý công việc giáo viên':'Trợ lý học tập của em'} onNavigate={onNavigate}><div className="assistant-page">
 <div className={'assistant-layout'+(historyOpen?' with-history':'')}>
 <button type="button" className="assistant-history-toggle" disabled={!historyOpen&&(busy||live)}
   aria-controls="conversation-history" aria-expanded={historyOpen}
   aria-label={historyOpen?'Thu gọn thanh hội thoại':'Mở thanh hội thoại'}
   title={historyOpen?'Thu gọn thanh hội thoại':'Mở thanh hội thoại'}
   onClick={()=>historyOpen?setHistoryOpen(false):void loadSessions()}>
   <ChatIcon kind="sidebar"/>
 </button>
 <aside hidden={!historyOpen} id="conversation-history" className="assistant-sidebar" aria-label="Hội thoại">
   <button type="button" className="assistant-new-session" disabled={busy||live} onClick={()=>{
     session.current='';attempt.current=null;setArchived(false);setEntries([]);setTasks({});setText('');setError('');setMenuId('');
     if(window.matchMedia('(max-width: 700px)').matches)setHistoryOpen(false);
     else void loadSessions();
   }}><span aria-hidden="true">＋</span> Cuộc hội thoại mới</button>
   <h3>Hội thoại đã lưu</h3>
   {sessions.length===0&&<p>Chưa có hội thoại đã lưu.</p>}
   {sessions.map(s=><div key={s.id} className="assistant-session-row"
     onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setMenuId(old=>old===s.id?'':old);}}
     onKeyDown={e=>{if(e.key==='Escape'){setMenuId('');e.currentTarget.querySelector<HTMLButtonElement>('.assistant-session-more')?.focus();}}}>
     <button type="button" className="assistant-session" aria-current={session.current===s.id?'true':undefined} disabled={busy||live} onClick={()=>{setMenuId('');void openHistory(s.id);}}>
       <span className="assistant-session-title" title={s.title}>{s.pinned?'★ ':''}{s.title}</span>
       <small>{new Date(s.created_at).toLocaleString('vi-VN',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</small>
     </button>
     <button type="button" className="assistant-session-more" aria-label={'Tùy chọn cho '+s.title} aria-expanded={menuId===s.id}
       disabled={busy||live} onClick={()=>setMenuId(menuId===s.id?'':s.id)}>⋮</button>
     {menuId===s.id&&<div className="assistant-session-actions" role="group" aria-label="Thao tác hội thoại">
       <button onClick={()=>void manageSession(s,'pin')}>{s.pinned?'Bỏ ghim':'Ghim'}</button>
       <button onClick={()=>void manageSession(s,'rename')}>Đổi tên</button>
       <button onClick={()=>void manageSession(s,'delete')}>Xóa</button>
     </div>}
   </div>)}
   {more&&<button disabled={busy||live} onClick={()=>void loadSessions(sessions.length)}>Xem thêm</button>}
 </aside>
 <div className="assistant-conversation">{live&&<small role="status">{cleanNotice(status)}</small>}{caps&&!caps.audio.configured&&<p>Giọng nói chưa sẵn sàng. Bạn có thể nhắn tin.</p>}{error&&<p role="alert" className="assistant-error">{cleanNotice(error)}</p>}<div className="assistant-log" role="log" aria-label="Nội dung hội thoại">{shown.map((e,i)=><article className={'assistant-message '+e.speaker} key={i}>
 <div className="assistant-byline">{e.speaker==='assistant'&&<ChatIcon kind="robot"/>}
 <strong>{e.speaker==='user'?userLabel:e.speaker==='microphone'?userLabel+' · Bản chép lời':e.text==='Kết quả hệ thống'?'Hệ thống':assistantLabel}</strong>
 {e.created_at&&<time dateTime={e.created_at}>{new Date(e.created_at).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'})}</time>}</div>
 {e.text!=='Kết quả hệ thống'&&<p>{renderLinkedText(e.text)}</p>}{e.results?.map(renderResult)}</article>)}</div>{detachedTasks.length>0&&<section aria-label="Trạng thái tác vụ"><h3>Công việc đã yêu cầu</h3>{detachedTasks.map(([id,t])=><div key={id}>{renderResult(t,0)}{t.result?.draft_id&&<button disabled={busy} onClick={()=>void send('Đọc bản nháp '+t.result.draft_id)}>Rà soát bản nháp</button>}</div>)}</section>}{(busy||live)&&progress&&<div className="assistant-progress" role="status" aria-live="polite"><span className="assistant-progress-dot" aria-hidden="true"/><span>{progressLabels[progress.stage]||'Đang xử lý yêu cầu'}<small aria-hidden="true"> · {progress.seconds} giây</small></span></div>}{archived?<p>Phiên này đã kết thúc. Chọn “Cuộc hội thoại mới” ở thanh bên để nhắn tiếp.</p>:<form onSubmit={e=>{e.preventDefault();void send(text);}}><input aria-label="Tin nhắn" value={text} maxLength={6000} onChange={e=>setText(e.target.value)} required placeholder="Nhập tin nhắn..."/>
 <button type="button" className="assistant-mic" aria-label={live?'Tắt mic':'Bật mic'} title={live?'Tắt mic':'Bật mic'} aria-pressed={live} disabled={!live&&(busy||!caps?.audio?.configured)} onClick={()=>live?stop():void start()}><ChatIcon kind="mic"/><i data-active={ready}/></button>
 <button disabled={busy||!text.trim()}>{busy?'Đang xử lý…':'Gửi'}</button></form>}</div></div></div></WorkflowFrame>;
}
