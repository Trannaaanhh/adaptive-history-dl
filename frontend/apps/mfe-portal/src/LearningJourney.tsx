import {useEffect,useRef,useState} from 'react';
import {tokenStorage} from '@adaptive-history/shared-types';
import './LearningJourney.css';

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

function JourneyProse({text}:{text:string}){
 return <div className="learning-journey__prose">{text.split(/\n\s*\n/).filter(Boolean).map((paragraph,index)=><p key={index}>{paragraph.trim()}</p>)}</div>;
}

export default function LearningJourney({workspace,onSource,onPage,onTool}:{workspace:any;onSource:()=>void;onPage:(page:number)=>void;onTool:(tool:string,activityId?:string)=>void}){
 const key=`ah_journey:${tokenStorage.getUser()?.id}:${workspace.document.id}:${workspace.version}`;
 const [stage,setStage]=useState(()=>Math.max(0,Math.min(4,Number(localStorage.getItem(key))||0)));
 const [menuOpen,setMenuOpen]=useState(false);
 const content=useRef<HTMLDivElement>(null);
 const curated=workspace.metadata?.journey_sections;
 const text=workspace.document.text||workspace.pages.map((page:any)=>page.text).join('\n');
 const context=curated?.context?.trim()||section(text,/^(?:#{1,3}\s*)?Bối cảnh\b/i);
 const development=curated?.development?.trim()||section(text,/^(?:#{1,3}\s*)?Diễn biến\b/i);
 const outcome=curated?.outcome?.trim()||section(text,/^(?:#{1,3}\s*)?(?:Kết quả|Ý nghĩa)\b/i);
 useEffect(()=>{localStorage.setItem(key,String(stage));const panel=content.current;if(panel)panel.scrollTop=Number(localStorage.getItem(key+':scroll:'+stage))||0;},[key,stage]);
 function go(next:number){setStage(next);setMenuOpen(false);}
 return <div className="learning-journey">
  <button className="learning-journey__mobile-toggle" aria-expanded={menuOpen} onClick={()=>setMenuOpen(!menuOpen)}>Chặng {stage+1}/{stages.length}: {stages[stage]} ▾</button>
  <nav className={menuOpen?'is-open':''} aria-label="Các chặng học">
   <div className="learning-journey__nav-heading"><span className="learning-journey__kicker">LEARNING PATH</span><h2>Hành trình bài học</h2><p>{stage+1}/{stages.length} chặng đang học</p></div>{stages.map((name,index)=><button key={name} aria-current={stage===index?'step':undefined} onClick={()=>go(index)}><span className="learning-journey__step-number">{index+1}</span><span>{name}</span>{index<stage&&<span className="learning-journey__step-state" aria-label="Đã hoàn thành">✓</span>}</button>)}
   <button className="learning-journey__source" onClick={onSource}>Xem tài liệu gốc</button>
  </nav>
  <div className="learning-journey__content" ref={content} onScroll={event=>localStorage.setItem(key+':scroll:'+stage,String(event.currentTarget.scrollTop))}>
   <div className="learning-journey__reading">
   <small>Chặng {stage+1}/{stages.length} · {workspace.document.title}</small>
   <h2>{stages[stage]}</h2>
   {stage===0&&<><p>Đọc tư liệu được giáo viên xuất bản trước khi bắt đầu.</p><blockquote>{workspace.pages[0]?.text?.slice(0,1400)||'Tài liệu này cần xem ở định dạng gốc.'}</blockquote><button onClick={()=>onPage(workspace.progress.last_page||1)}>Đọc tiếp từ trang {workspace.progress.last_page||1}</button></>}
   {stage===1&&(context?<JourneyProse text={context}/>:<p>Học liệu chưa có phần bối cảnh riêng được biên tập. Hãy đọc tư liệu gốc để tìm bối cảnh của sự kiện.</p>)}
   {stage===2&&(development?<JourneyProse text={development}/>:<p>Học liệu chưa có phần diễn biến riêng được biên tập. Hãy đọc tư liệu gốc để tìm hiểu thêm.</p>)}
   {stage===3&&(outcome?<JourneyProse text={outcome}/>:<p>Học liệu chưa có phần kết quả và ý nghĩa riêng được biên tập. Hãy đối chiếu với tài liệu gốc.</p>)}
   {[1,2,3].includes(stage)&&workspace.document.source_url&&<p><a href={workspace.document.source_url} target="_blank" rel="noreferrer">Đối chiếu nguồn tư liệu ↗</a></p>}
   {stage===4&&<><p>Chọn hoạt động đã được xuất bản cho bài học này.</p>{workspace.activities.length?workspace.activities.map((activity:any)=><button className="learning-journey__activity" key={activity.id} onClick={()=>onTool(activity.kind==='flashcard'||activity.kind==='timeline'?'cards':activity.kind,activity.id)}>{activity.title}</button>):<p>Chưa có hoạt động được xuất bản.</p>}<button onClick={()=>onTool('cat')}>Kiểm tra kiến thức</button></>}
   <div className="learning-journey__footer"><button onClick={onSource}>Tài liệu gốc</button>{stage<stages.length-1&&<button onClick={()=>go(stage+1)}>Tiếp tục: {stages[stage+1]} →</button>}</div>
   </div>
  </div>
 </div>;
}
