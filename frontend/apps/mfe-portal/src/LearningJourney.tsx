import {useEffect,useMemo,useRef,useState} from 'react';
import {apiFetch,tokenStorage} from '@adaptive-history/shared-types';
import {Feedback,Load,useAction,useData} from '../../shell/src/components/WorkflowUI';
import './LearningJourney.css';

type Event={id:string;title:string;date:string;description:string;source_url:string;geometry?:{coordinates?:[number,number][]}};
const stages=['Dẫn nhập','Bối cảnh','Diễn biến','Kết quả, ý nghĩa','Luyện tập'];

function section(text:string,heading:RegExp){
 const lines=text.replace(/\r\n/g,'\n').split('\n');
 const start=lines.findIndex(line=>heading.test(line.trim()));
 if(start<0)return '';
 const body:string[]=[];
 for(const line of lines.slice(start+1)){
  if(/^(?:#{1,3}\s*)?(?:Dẫn nhập|Bối cảnh|Diễn biến|Kết quả|Ý nghĩa|Luyện tập)\b/i.test(line.trim()))break;
  body.push(line);
 }
 return body.join('\n').trim().slice(0,2600);
}

export default function LearningJourney({workspace,onSource,onPage,onTool}:{workspace:any;onSource:()=>void;onPage:(page:number)=>void;onTool:(tool:string)=>void}){
 const key=`ah_journey:${tokenStorage.getUser()?.id}:${workspace.document.id}:${workspace.version}`;
 const [stage,setStage]=useState(()=>Math.max(0,Math.min(4,Number(localStorage.getItem(key))||0)));
 const [menuOpen,setMenuOpen]=useState(false);
 const [selectedEvent,setSelectedEvent]=useState('');
 const content=useRef<HTMLDivElement>(null);
 const events=useData<Event[]>(workspace.document.topic_id?'/api/v1/learning/campaign-events?topic_id='+encodeURIComponent(workspace.document.topic_id):null);
 const notes=useData<{id:string;title:string;content:string}[]>('/api/v1/student/notes');
 const action=useAction();
 const selected=events.data?.find(event=>event.id===selectedEvent)||events.data?.[0];
 const text=workspace.document.text||workspace.pages.map((page:any)=>page.text).join('\n');
 const context=useMemo(()=>section(text,/^(?:#{1,3}\s*)?Bối cảnh\b/i),[text]);
 const outcome=useMemo(()=>section(text,/^(?:#{1,3}\s*)?(?:Kết quả|Ý nghĩa)\b/i),[text]);
 const coordinates=selected?.geometry?.coordinates?.filter(([x,y])=>Number.isFinite(x)&&Number.isFinite(y))||[];
 const points=coordinates.map(([x,y])=>`${20+(x+180)/360*260},${150-(y+90)/180*130}`).join(' ');
 useEffect(()=>{localStorage.setItem(key,String(stage));const panel=content.current;if(panel)panel.scrollTop=Number(localStorage.getItem(key+':scroll:'+stage))||0;},[key,stage]);
 function go(next:number){setStage(next);setMenuOpen(false);}
 return <div className="learning-journey">
  <button className="learning-journey__mobile-toggle" aria-expanded={menuOpen} onClick={()=>setMenuOpen(!menuOpen)}>Chặng {stage+1}/{stages.length}: {stages[stage]} ▾</button>
  <nav className={menuOpen?'is-open':''} aria-label="Các chặng học">
   <h2>Hành trình bài học</h2>{stages.map((name,index)=><button key={name} aria-current={stage===index?'step':undefined} onClick={()=>go(index)}>{index+1}. {name}</button>)}
   <button className="learning-journey__source" onClick={onSource}>Xem tài liệu gốc</button>
  </nav>
  <div className="learning-journey__content" ref={content} onScroll={event=>localStorage.setItem(key+':scroll:'+stage,String(event.currentTarget.scrollTop))}>
   <small>Chặng {stage+1}/{stages.length} · {workspace.document.title}</small>
   <h2>{stages[stage]}</h2>
   {stage===0&&<><p>Đọc tư liệu được giáo viên xuất bản trước khi bắt đầu.</p><blockquote>{workspace.pages[0]?.text?.slice(0,1400)||'Tài liệu này cần xem ở định dạng gốc.'}</blockquote><button onClick={()=>onPage(workspace.progress.last_page||1)}>Đọc tiếp từ trang {workspace.progress.last_page||1}</button></>}
   {stage===1&&(context?<p className="learning-journey__text">{context}</p>:<p>Học liệu chưa có phần bối cảnh riêng được biên tập. Hãy đọc tư liệu gốc để tìm bối cảnh của sự kiện.</p>)}
   {stage===2&&<>
    <Load {...events}/>
    {!events.loading&&events.data?.length===0&&<p>Chưa có mốc diễn biến được duyệt cho chủ đề này.</p>}
    {events.data?.length?<>
     <p className="learning-journey__timeline-hint">Chọn mốc trên trục để xem tư liệu và nguồn.</p>
     <div className="learning-journey__timeline-scroll" tabIndex={0} aria-label="Trục thời gian các mốc đã duyệt">
      <div className="learning-journey__timeline-track" role="list">
       {events.data.map((event,index)=><div className="learning-journey__timeline-stop" role="listitem" key={event.id}>
        <button className="learning-journey__timeline-heading" aria-pressed={selected?.id===event.id} onClick={()=>setSelectedEvent(event.id)} aria-label={`Mốc ${index+1}: ${event.date}, ${event.title}`}><time>{event.date}</time><strong>{event.title}</strong></button>
        <span className="learning-journey__timeline-dot" aria-hidden="true"/>
        <button className="learning-journey__timeline-summary" aria-pressed={selected?.id===event.id} onClick={()=>setSelectedEvent(event.id)}><span>{event.description}</span><small>Xem chi tiết và nguồn</small></button>
       </div>)}
      </div>
     </div>
     {selected&&<article className="learning-journey__timeline-detail"><h3>{selected.date} · {selected.title}</h3><p>{selected.description}</p>{coordinates.length>0&&<><svg viewBox="0 0 300 170" role="img" aria-label={'Sơ đồ tọa độ của '+selected.title}>{coordinates.length>1?<polyline points={points} fill="none" stroke="#ad3d35" strokeWidth="3"/>:<circle cx={Number(points.split(',')[0])} cy={Number(points.split(',')[1])} r="6" fill="#ad3d35"/>}</svg><small>Sơ đồ tọa độ nguồn khai báo; không thể hiện biên giới lịch sử.</small></>}{selected.source_url&&<a href={selected.source_url} target="_blank" rel="noreferrer">Xem nguồn mốc này</a>}<Feedback {...action}/><button disabled={action.busy||!!notes.data?.some(note=>note.title===`[Mốc] ${selected.date} · ${selected.title}`)} onClick={()=>void action.run(async()=>{await apiFetch('/api/v1/student/notes',{method:'POST',body:JSON.stringify({title:`[Mốc] ${selected.date} · ${selected.title}`,content:`${selected.description}\nNguồn: ${selected.source_url}`,topic_id:workspace.document.topic_id})});notes.refresh();action.setMessage('Đã lưu mốc vào Sổ tay.');})}>Lưu mốc vào timeline cá nhân</button></article>}
    </>:null}
   </>}
   {stage===3&&(outcome?<p className="learning-journey__text">{outcome}</p>:<p>Học liệu chưa có phần kết quả và ý nghĩa riêng được biên tập. Hãy đối chiếu với tài liệu gốc.</p>)}
   {stage===4&&<><p>Chọn hoạt động đã được xuất bản cho bài học này.</p>{workspace.activities.length?workspace.activities.map((activity:any)=><button className="learning-journey__activity" key={activity.id} onClick={()=>onTool(activity.kind==='flashcard'||activity.kind==='timeline'?'cards':activity.kind)}>{activity.title}</button>):<p>Chưa có hoạt động được xuất bản.</p>}<button onClick={()=>onTool('cat')}>Kiểm tra kiến thức</button></>}
   <div className="learning-journey__footer"><button onClick={onSource}>Tài liệu gốc</button>{stage<stages.length-1&&<button onClick={()=>go(stage+1)}>Tiếp tục: {stages[stage+1]} →</button>}</div>
  </div>
 </div>;
}
