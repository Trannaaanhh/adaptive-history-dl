import {selectedWorkspace} from '../../shell/src/components/RoleContextSwitcher';
import {useEffect,useRef,useState} from 'react';
import {apiFetch,API_BASE_URL,type RemoteAppProps} from '@adaptive-history/shared-types';
import {WorkflowFrame} from '../../shell/src/components/WorkflowUI';
import './AssistantPage.css';
type Props={role:'STUDENT'|'TEACHER';onNavigate?:RemoteAppProps['onNavigate']};
type Entry={speaker:string;text:string;created_at?:string;results?:any[]};
const cleanNotice=(text:string)=>text.replace(/Google\s+Gemini(?:\s+Live)?|Gemini(?:\s+Live)?/gi,'trợ lý');
const labels:Record<string,string>={QUEUED:'Đang chờ xử lý',PROCESSING:'Đang soạn',DRAFT:'Bản nháp cần rà soát',WAITING_REVIEW:'Chờ duyệt',AWAITING_CONFIRMATION:'Chờ xác nhận',COMPLETED:'Hoàn thành',ERROR:'Có lỗi',STALE:'Dữ liệu đã thay đổi',CANCELLED:'Đã hủy',BLOCKED:'Chưa thể thực hiện',EXPIRED:'Xác nhận hết hạn'};
function ChatIcon({kind}:{kind:'robot'|'mic'|'sidebar'}){
 return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
   {kind==='sidebar'?<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></>:
    kind==='mic'?<><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4m-3 0h6"/></>:
    <><rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4M2 12v4m20-4v4m-13-4h.5m5.5 0h.5M10 16h4"/><circle cx="12" cy="3" r="1"/></>}
 </svg>;
}
export default function AssistantPage({role,onNavigate}:Props){
 const[entries,setEntries]=useState<Entry[]>([]),[text,setText]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[status,setStatus]=useState('Chưa bật mic'),[live,setLive]=useState(false),[caps,setCaps]=useState<any>(null),[tasks,setTasks]=useState<Record<string,any>>({});
 const session=useRef(''),socket=useRef<WebSocket|null>(null),stream=useRef<MediaStream|null>(null),audio=useRef<AudioContext|null>(null),processor=useRef<ScriptProcessorNode|null>(null),source=useRef<MediaStreamAudioSourceNode|null>(null),playing=useRef<AudioBufferSourceNode[]>([]),nextPlay=useRef(0),generation=useRef(0),mounted=useRef(true),request=useRef<AbortController|null>(null),attempt=useRef<{text:string;id:string}|null>(null);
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
     session.current=id;attempt.current=null;setEntries(history.entries);setArchived(history.expired);
     setText('');setTasks({});if(window.matchMedia('(max-width: 700px)').matches)setHistoryOpen(false);
   } catch(e){setError((e as Error).message);} finally{setBusy(false);}
 }
 const append=(item:Entry)=>{if(mounted.current)setEntries(x=>[...x,{created_at:new Date().toISOString(),...item}]);};
 function stopPlayback(){playing.current.forEach(n=>{try{n.stop();}catch{}});playing.current=[];nextPlay.current=0;}
 function stop(){generation.current++;processor.current?.disconnect();source.current?.disconnect();processor.current=null;source.current=null;stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;stopPlayback();if(socket.current){if(socket.current.readyState===1)socket.current.send(JSON.stringify({type:'stop'}));socket.current.close();socket.current=null;}void audio.current?.close();audio.current=null;if(mounted.current){setLive(false);setStatus('Đã tắt mic');}}
 useEffect(()=>{mounted.current=true;if(window.matchMedia("(min-width: 701px)").matches)void loadSessions();apiFetch('/api/v1/assistant/capabilities').then(setCaps).catch(e=>setError(e.message));const hide=()=>{if(document.hidden)stop();};const expire=()=>{stop();session.current='';};document.addEventListener('visibilitychange',hide);window.addEventListener('ah-session-expired',expire);return()=>{mounted.current=false;request.current?.abort();stop();document.removeEventListener('visibilitychange',hide);window.removeEventListener('ah-session-expired',expire);};},[]);
 async function ensureSession(){if(session.current)return;const r=await apiFetch<any>('/api/v1/assistant/sessions',{method:'POST',body:JSON.stringify({workspace:selectedWorkspace()})});session.current=r.session_id;}
 function showResults(results:any[]){for(const r of results){if(r?.navigation)navigate(r.navigation);if(r?.task_id)setTasks(old=>({...old,[r.task_id]:r}));}append({speaker:'assistant',text:'Kết quả hệ thống',results});}
 useEffect(()=>{const ids=Object.keys(tasks).filter(k=>['QUEUED','PROCESSING'].includes(tasks[k].status));if(!ids.length)return;let active=true;const timer=setInterval(()=>{for(const id of ids)apiFetch<any>('/api/v1/assistant/tasks/'+id).then(t=>{if(active)setTasks(old=>({...old,[id]:t}));}).catch(()=>{});},2000);return()=>{active=false;clearInterval(timer);};},[tasks]);
 async function send(value:string){if(!value.trim()||busy)return;if(socket.current?.readyState===1){append({speaker:'user',text:value});socket.current.send(JSON.stringify({type:'text',text:value}));setText('');return;}setBusy(true);setError('');append({speaker:'user',text:value});setText('');request.current=new AbortController();try{await ensureSession();const id=attempt.current?.text===value?attempt.current.id:crypto.randomUUID();attempt.current={text:value,id};const reply=await apiFetch<any>('/api/v1/assistant/sessions/'+session.current+'/messages',{method:'POST',signal:request.current.signal,body:JSON.stringify({message:value,request_id:id})});append({speaker:'assistant',text:reply.message,results:reply.results});for(const r of reply.results||[]){if(r.task_id)setTasks(old=>({...old,[r.task_id]:r}));if(r.navigation)navigate(r.navigation);}attempt.current=null;}catch(e){if(mounted.current)setError((e as Error).message);}finally{if(mounted.current){setBusy(false);if(session.current)apiFetch<any[]>('/api/v1/assistant/sessions/'+session.current+'/tasks').then(rows=>{if(mounted.current)setTasks(old=>({...old,...Object.fromEntries(rows.map(t=>[t.task_id,t]))}));}).catch(()=>{});}}}
 async function start(){stop();const version=generation.current;setLive(true);setError('');setStatus('Đang mở mic…');try{if(!navigator.mediaDevices?.getUserMedia)throw Error('Micrô chỉ hoạt động khi dùng kết nối HTTPS hoặc chạy trang trên máy này.');await ensureSession();const ticket=await apiFetch<any>('/api/v1/assistant/sessions/'+session.current+'/ticket',{method:'POST'});const mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});if(version!==generation.current){mic.getTracks().forEach(t=>t.stop());return;}stream.current=mic;const ctx=new AudioContext();audio.current=ctx;await ctx.resume();const url=new URL('/api/v1/assistant/live',API_BASE_URL);url.protocol=url.protocol==='https:'?'wss:':'ws:';const ws=new WebSocket(url);socket.current=ws;setLive(true);setStatus('Đang kết nối…');ws.onopen=()=>ws.send(JSON.stringify({ticket:ticket.live_ticket}));ws.onmessage=e=>{if(version!==generation.current)return;const p=JSON.parse(e.data);if(p.type==='ready'){setStatus('Đang nghe…');const src=ctx.createMediaStreamSource(mic);source.current=src;const proc=ctx.createScriptProcessor(4096,1,1);processor.current=proc;const mute=ctx.createGain();mute.gain.value=0;src.connect(proc);proc.connect(mute);mute.connect(ctx.destination);proc.onaudioprocess=event=>{if(ws.readyState!==1)return;const input=event.inputBuffer.getChannelData(0),ratio=ctx.sampleRate/16000;const pcm=new Int16Array(Math.floor(input.length/ratio));for(let i=0;i<pcm.length;i++){const at=i*ratio,lo=Math.floor(at),hi=Math.min(lo+1,input.length-1);const sample=input[lo]+(input[hi]-input[lo])*(at-lo);pcm[i]=Math.max(-1,Math.min(1,sample))*32767;}const bytes=new Uint8Array(pcm.buffer);let binary='';bytes.forEach(b=>binary+=String.fromCharCode(b));ws.send(JSON.stringify({type:'audio',data:btoa(binary)}));};}else if(p.type==='audio'){const bytes=Uint8Array.from(atob(p.data),(c:string)=>c.charCodeAt(0));const samples=new Int16Array(bytes.buffer);const match=/rate=(\d+)/.exec(p.mime_type||'');const buffer=ctx.createBuffer(1,samples.length,match?Number(match[1]):24000);const channel=buffer.getChannelData(0);samples.forEach((v,i)=>channel[i]=v/32768);const node=ctx.createBufferSource();node.buffer=buffer;node.connect(ctx.destination);const time=Math.max(ctx.currentTime,nextPlay.current);nextPlay.current=time+buffer.duration;playing.current.push(node);node.onended=()=>{playing.current=playing.current.filter(n=>n!==node);};node.start(time);}else if(p.type==='interrupted'){stopPlayback();setStatus('Đang nghe bạn…');}else if(p.type==='transcript'){const speaker=p.speaker==='user'?'microphone':'assistant';setEntries(old=>{const last=old[old.length-1];return last&&!last.results&&last.speaker===speaker?[...old.slice(0,-1),{...last,text:last.text+p.text}]:[...old,{speaker,text:p.text,created_at:new Date().toISOString()}];});}else if(p.type==='result')showResults([p.result]);else if(p.type==='error'){setError(p.message);stop();}else if(p.type==='notice')setStatus(p.message);};ws.onerror=()=>{setError('Kết nối realtime không thành công; bạn vẫn có thể chat chữ.');stop();};ws.onclose=()=>{if(version===generation.current)stop();};}catch(e){setError((e as Error).message);stop();}}
 function navigate(n:any){stop();const url=new URL(location.href);for(const k of ['assignmentId','documentId'])if(n[k])url.searchParams.set(k==='documentId'?'document':k,n[k]);history.replaceState({},'',url);onNavigate?.(n.tab);}
 const assistantLabel=role==='STUDENT'?'Trợ lý học tập':'Trợ lý giáo viên';
 const userLabel=role==='STUDENT'?'Học sinh':'Giáo viên';
 const shown:Entry[]=entries.length?entries:[{speaker:'assistant',text:role==='STUDENT'?'Bạn muốn hỏi về bài học nào?':'Bạn muốn chuẩn bị bài gì?'}];
 const renderResult=(r:any,i:number)=><section className="assistant-result" key={i}><strong>{labels[r.status]||'Thông tin từ hệ thống'}</strong>{r.summary&&<p>{r.summary}</p>}{r.message&&<p>{r.message}</p>}{r.error&&<p role="alert">{cleanNotice(r.error)}</p>}{r.assignment_id&&<p>Đã tạo bài: {r.students??'—'} học sinh · {r.questions??'—'} câu · {r.duration_minutes??'—'} phút.</p>}{r.confirm_phrase&&<p>Kiểm tra bản xem trước, sau đó gõ “{r.confirm_phrase}” và bấm Gửi để xác nhận. Gõ “Hủy” để bỏ.</p>}{r.navigation&&<button onClick={()=>navigate(r.navigation)}>Mở nội dung</button>}{r.topics&&<div aria-label="Danh sách chủ đề"><p>{r.total} chủ đề phù hợp</p>{r.topics.map((t:any)=><article key={t.id}><strong>{t.selection_number}. {t.title}</strong><p>Mã: {t.code} · {t.eligible_question_count} câu đủ điều kiện</p><button disabled={busy} onClick={()=>void send('Tôi chọn chủ đề '+t.title+' (mã '+t.code+'). Giữ các yêu cầu lớp, số câu và thời lượng đã trao đổi.')}>Chọn chủ đề {t.title}</button></article>)}{r.next_offset!=null&&<button disabled={busy} onClick={()=>void send('Xem tiếp danh sách chủ đề với từ khóa '+JSON.stringify(r.query||'')+', offset '+r.next_offset+'.')}>Xem thêm chủ đề</button>}<p>Có thể nói hoặc gõ “Chọn số …” theo danh sách vừa xem.</p></div>}{r.classes?.map((c:any)=><p key={c.id}>{c.name} · Khối {c.grade} · {c.school_year}</p>)}{r.tasks?.map((t:any,i:number)=><article key={i}><b>{t.title}</b><p>{t.status==='COMPLETED'?'Đã nộp':'Chưa nộp'} · Hạn: {t.due_at?new Date(t.due_at).toLocaleString('vi-VN'):'Không đặt'}</p>{role==='STUDENT'&&<button onClick={()=>navigate({tab:'assignments',assignmentId:t.assignment_id})}>Mở bài</button>}</article>)}{r.notices?.map((n:any,j:number)=><article key={j}><b>{n.title}</b><p>{n.body}</p></article>)}{r.sources?.map((s:any)=><article key={s.id}><b>{s.title}</b>{role==='STUDENT'&&s.navigation&&<button onClick={()=>navigate(s.navigation)}>Mở học liệu</button>}{s.source_url&&<a href={s.source_url} target="_blank" rel="noreferrer">Xem nguồn</a>}{s.text&&<details><summary>Nội dung nguồn</summary><p>{s.text}</p></details>}</article>)}{Array.isArray(r.questions)&&<details><summary>Xem {r.questions.length} câu trong bản xem trước</summary>{r.questions.map((q:any,j:number)=><article key={j}><b>{j+1}. {q.content}</b>{q.options?.map((o:string,k:number)=><p key={k}>{'ABCD'[k]}. {o}</p>)}<p>{q.explanation}</p></article>)}</details>}{r.result?.draft_id&&<p>Bản nháp đã lưu. Có thể yêu cầu “Đọc bản nháp {r.result.draft_id}” để rà soát.</p>}</section>;
 return <WorkflowFrame role={role} title={role==='TEACHER'?'Trợ lý công việc giáo viên':'Trợ lý học tập của em'} onNavigate={onNavigate}><div className="assistant-page"><div className="assistant-controls"><button onClick={()=>void start()} disabled={archived||live||busy||!caps?.audio?.configured}>Bắt đầu nói chuyện</button><button disabled={busy||live} onClick={()=>{session.current='';attempt.current=null;setArchived(false);if(historyOpen)void loadSessions();setEntries([]);setTasks({});setText('');setError('');}}>Nội thoại mới</button></div>
 <div className={'assistant-layout'+(historyOpen?' with-history':'')}>
 <button type="button" className="assistant-history-toggle" disabled={!historyOpen&&(busy||live)}
   aria-controls="conversation-history" aria-expanded={historyOpen}
   aria-label={historyOpen?'Thu gọn lịch sử hội thoại':'Mở lịch sử hội thoại'}
   title={historyOpen?'Thu gọn lịch sử hội thoại':'Mở lịch sử hội thoại'}
   onClick={()=>historyOpen?setHistoryOpen(false):void loadSessions()}>
   <ChatIcon kind="sidebar"/>
 </button>
 <aside hidden={!historyOpen} id="conversation-history" className="assistant-sidebar" aria-label="Lịch sử hội thoại">
   <h3>Lịch sử hội thoại</h3>
   {sessions.length===0&&<p>Chưa có hội thoại đã lưu.</p>}
   {sessions.map(s=><div key={s.id} className="assistant-session-row"
     onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setMenuId(old=>old===s.id?'':old);}}
     onKeyDown={e=>{if(e.key==='Escape'){setMenuId('');e.currentTarget.querySelector<HTMLButtonElement>('.assistant-session-more')?.focus();}}}>
     <button type="button" className="assistant-session" aria-current={session.current===s.id?'true':undefined} disabled={busy||live} onClick={()=>{setMenuId('');void openHistory(s.id);}}>
       <span>{s.title}</span><small>{s.pinned?'Đã ghim · ':''}{new Date(s.created_at).toLocaleString('vi-VN')}</small>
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
 <div className="assistant-conversation">{role==='TEACHER'&&caps?.workflow_tools&&<button disabled={busy||archived} onClick={()=>void send('Cho tôi xem danh sách chủ đề hiện có để chọn. Tôi chưa biết tên hoặc mã chủ đề.')}>Xem danh sách chủ đề</button>}{live&&<small role="status">{cleanNotice(status)}</small>}{caps&&!caps.audio.configured&&<p>Giọng nói chưa sẵn sàng. Bạn có thể nhắn tin.</p>}{error&&<p role="alert" className="assistant-error">{cleanNotice(error)}</p>}<div className="assistant-log" role="log" aria-label="Nội dung hội thoại">{shown.map((e,i)=><article className={'assistant-message '+e.speaker} key={i}>
 <div className="assistant-byline">{e.speaker==='assistant'&&<ChatIcon kind="robot"/>}
 <strong>{e.speaker==='user'?userLabel:e.speaker==='microphone'?userLabel+' · Bản chép lời':e.text==='Kết quả hệ thống'?'Hệ thống':assistantLabel}</strong>
 {e.created_at&&<time dateTime={e.created_at}>{new Date(e.created_at).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'})}</time>}</div>
 {e.text!=='Kết quả hệ thống'&&<p>{e.text}</p>}{e.results?.map(renderResult)}</article>)}</div>{Object.entries(tasks).length>0&&<section aria-label="Trạng thái tác vụ"><h3>Công việc đã yêu cầu</h3>{Object.entries(tasks).map(([id,t])=><div key={id}>{renderResult(t,0)}{t.result?.draft_id&&<button disabled={busy} onClick={()=>void send('Đọc bản nháp '+t.result.draft_id)}>Rà soát bản nháp</button>}</div>)}</section>}{archived?<p>Phiên này đã kết thúc. Chọn Hội thoại mới để nhắn tiếp.</p>:<form onSubmit={e=>{e.preventDefault();void send(text);}}><input aria-label="Tin nhắn" value={text} maxLength={6000} onChange={e=>setText(e.target.value)} required placeholder="Nhập tin nhắn..."/>
 <button type="button" className="assistant-mic" aria-label={live?'Tắt mic':'Bật mic'} title={live?'Tắt mic':'Bật mic'} aria-pressed={live} disabled={!live&&(busy||!caps?.audio?.configured)} onClick={()=>live?stop():void start()}><ChatIcon kind="mic"/><i data-active={live&&!!processor.current}/></button>
 <button disabled={busy||!text.trim()}>{busy?'Đang xử lý…':'Gửi'}</button></form>}</div></div></div></WorkflowFrame>;
}
